from __future__ import annotations

import json
import subprocess
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FLOW_PATH = ROOT / "n8n" / "flows" / "flow1_ingest_template.json"
FLOW3_PATH = ROOT / "n8n" / "flows" / "flow3_publish_template.json"


class N8NFlowTemplateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        if not FLOW_PATH.exists():
            raise unittest.SkipTest(f"Flow template missing: {FLOW_PATH}")
        cls.flow = json.loads(FLOW_PATH.read_text())
        cls.nodes = {node["name"]: node for node in cls.flow["nodes"]}

    def run_code_node(
        self,
        node_name: str,
        *,
        json_payload: dict,
        env: dict | None = None,
        linked_nodes: dict | None = None,
        items: list[dict] | None = None,
    ) -> dict:
        code = self.nodes[node_name]["parameters"]["jsCode"]
        script = f"""
const fn = new Function("$json", "$env", "$", "items", "console", {json.dumps(code)});
const linkedNodes = {json.dumps(linked_nodes or {})};
const logs = [];
function recordLog(...values) {{
  logs.push(values.map((value) => String(value)).join(" "));
}}
const consoleMock = {{
  log: recordLog,
  warn: recordLog,
  error: recordLog,
  info: recordLog,
  debug: recordLog,
  trace: recordLog,
}};
function $(name) {{
  const linked = linkedNodes[name];
  if (!linked) {{
    throw new Error(`Missing linked node: ${{name}}`);
  }}
  return {{
    first() {{
      return {{ json: linked.firstJson ?? linked.itemJson }};
    }},
    item: {{
      json: linked.itemJson ?? linked.firstJson,
    }},
  }};
}}
const result = fn(
  {json.dumps(json_payload)},
  {json.dumps(env or {})},
  $,
  {json.dumps(items or [{"json": json_payload}])},
  consoleMock,
);
process.stdout.write(JSON.stringify({{ result, logs }}));
"""
        try:
            completed = subprocess.run(
                ["node", "-e", script],
                check=True,
                capture_output=True,
                text=True,
                cwd=ROOT,
                timeout=10,
            )
        except subprocess.CalledProcessError as exc:
            self.fail(
                "Node code execution failed with "
                f"return code {exc.returncode}\nSTDOUT:\n{exc.stdout}\nSTDERR:\n{exc.stderr}"
            )
        except subprocess.TimeoutExpired as exc:
            stdout = exc.stdout.decode() if isinstance(exc.stdout, bytes) else exc.stdout
            stderr = exc.stderr.decode() if isinstance(exc.stderr, bytes) else exc.stderr
            self.fail(
                "Node code execution timed out after 10s\n"
                f"STDOUT:\n{stdout}\nSTDERR:\n{stderr}"
            )
        return json.loads(completed.stdout)

    def test_flow1_template_has_importable_top_level_id(self) -> None:
        self.assertEqual(self.flow["id"], "5c7568b5-f1e8-4ed3-b111-5e6f44a77e2d")

    def test_flow1_template_contains_expected_nodes(self) -> None:
        expected = {
            "Manual Trigger",
            "Schedule Trigger",
            "Flow Config",
            "Log Triggered",
            "Execute Scraper",
            "Parse Scraper Stdout",
            "No Posts?",
            "Split In Batches",
            "Build Review Payload",
            "Build AI Prompt",
            "AI Eligible?",
            "Gemini Request",
            "Normalize Gemini Result",
            "AI Failed?",
            "Log AI Fallback",
            "Save To Convex",
            "Log Saved To Review",
            "No Posts Complete",
        }
        self.assertTrue(expected.issubset(self.nodes.keys()))

    def test_split_in_batches_declares_explicit_batch_size(self) -> None:
        options = self.nodes["Split In Batches"]["parameters"]["options"]
        self.assertEqual(options["batchSize"], 10)

    def test_execute_scraper_uses_env_paths_and_machine_output(self) -> None:
        command = self.nodes["Execute Scraper"]["parameters"]["command"]
        self.assertIn("$env.SCRIPTS_PATH", command)
        self.assertIn("telethon_scraper.py", command)
        self.assertIn("--since=\"15m\"", command)
        self.assertIn("--output=\"json\"", command)

    def test_build_review_payload_keeps_pricing_in_pre_ai_step(self) -> None:
        code = self.nodes["Build Review Payload"]["parameters"]["jsCode"]
        self.assertIn("$env.DEFAULT_MARGIN_TYPE", code)
        self.assertIn("$env.DEFAULT_MARGIN", code)
        self.assertIn("const pricingType = config.pricing_type || defaultPricingType", code)
        self.assertIn("generated_caption: originalCaption", code)
        self.assertIn("status: 'pending_review'", code)
        self.assertIn("ai_failed: false", code)
        self.assertIn("pricingFormula = 'unpriced'", code)
        self.assertIn("case 'fixed'", code)
        self.assertIn("case 'percentage'", code)
        self.assertIn("case 'same'", code)

    def test_build_ai_prompt_adds_prompt_text_and_skip_reasons(self) -> None:
        code = self.nodes["Build AI Prompt"]["parameters"]["jsCode"]
        self.assertIn("normalized_original_caption", code)
        self.assertIn("ai_prompt_text", code)
        self.assertIn("price_missing_for_ai", code)
        self.assertIn("empty_original_caption", code)
        self.assertIn("slice(0, 2000)", code)
        self.assertIn("ai_style_prompt", code)

    def test_build_ai_prompt_marks_unpriced_items_ineligible(self) -> None:
        result = self.run_code_node(
            "Build AI Prompt",
            json_payload={
                "category": "casual",
                "my_price": 0,
                "price_found": False,
                "original_caption": "  Cotton set   with   relaxed fit  ",
                "generated_caption": "fallback",
                "ai_style_prompt": "  Keep it lively.  ",
            },
        )
        payload = result["result"][0]["json"]
        self.assertFalse(payload["ai_eligible"])
        self.assertTrue(payload["ai_failed"])
        self.assertEqual(payload["failure_reason"], "price_missing_for_ai")
        self.assertIn("Original caption: Cotton set with relaxed fit", payload["ai_prompt_text"])
        self.assertIn("Additional style instructions:\nKeep it lively.", payload["ai_prompt_text"])

    def test_normalize_gemini_result_uses_generated_caption_on_success(self) -> None:
        linked_payload = {
            "source_channel": "-100123",
            "source_message_id": 42,
            "original_caption": "fallback caption",
            "generated_caption": "fallback caption",
            "ai_failed": False,
        }
        result = self.run_code_node(
            "Normalize Gemini Result",
            json_payload={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": "  السعر: $27\nقطعة مميزة\nللطلب تواصل معنا 📩  ",
                                }
                            ]
                        }
                    }
                ]
            },
            linked_nodes={"Build AI Prompt": {"itemJson": linked_payload}},
        )
        payload = result["result"][0]["json"]
        self.assertEqual(payload["generated_caption"], "السعر: $27\nقطعة مميزة\nللطلب تواصل معنا 📩")
        self.assertFalse(payload["ai_failed"])
        self.assertIsNone(payload.get("failure_reason"))
        self.assertEqual(result["logs"], [])

    def test_normalize_gemini_result_falls_back_and_logs_failed_event(self) -> None:
        linked_payload = {
            "source_channel": "-100123",
            "source_message_id": 42,
            "original_caption": "fallback caption",
            "generated_caption": "fallback caption",
            "ai_failed": False,
        }
        result = self.run_code_node(
            "Normalize Gemini Result",
            json_payload={"error": {"message": "429 Too Many Requests"}},
            linked_nodes={"Build AI Prompt": {"itemJson": linked_payload}},
        )
        payload = result["result"][0]["json"]
        self.assertEqual(payload["generated_caption"], "fallback caption")
        self.assertTrue(payload["ai_failed"])
        self.assertEqual(payload["failure_reason"], "gemini_http_error")
        self.assertEqual(len(result["logs"]), 1)
        log_payload = json.loads(result["logs"][0])
        self.assertEqual(log_payload["event"], "n8n.flow1.ingest.failed")
        self.assertEqual(log_payload["source_channel"], "-100123")
        self.assertEqual(log_payload["reason"], "gemini_http_error")

    def test_flow1_template_emits_structured_logging_events(self) -> None:
        trigger_code = self.nodes["Log Triggered"]["parameters"]["jsCode"]
        normalize_code = self.nodes["Normalize Gemini Result"]["parameters"]["jsCode"]
        fallback_code = self.nodes["Log AI Fallback"]["parameters"]["jsCode"]
        saved_code = self.nodes["Log Saved To Review"]["parameters"]["jsCode"]
        self.assertIn("n8n.flow1.ingest.triggered", trigger_code)
        self.assertIn("n8n.flow1.ingest.failed", normalize_code)
        self.assertIn("n8n.flow1.ingest.ai_fallback", fallback_code)
        self.assertIn("n8n.flow1.ingest.saved_to_review", saved_code)
        self.assertIn("console.log(JSON.stringify", trigger_code)
        self.assertIn("console.log(JSON.stringify", normalize_code)
        self.assertIn("console.log(JSON.stringify", fallback_code)
        self.assertIn("console.log(JSON.stringify", saved_code)
        self.assertIn("ai_failed", saved_code)
        self.assertIn("deduped", saved_code)

    def test_flow1_template_writes_to_posts_create(self) -> None:
        body = self.nodes["Save To Convex"]["parameters"]["jsonBody"]
        self.assertIn("posts:create", body)
        self.assertIn("generated_caption: $json.generated_caption", body)
        self.assertIn("failure_reason: $json.failure_reason", body)
        self.assertNotIn("ai_prompt_text", body)
        self.assertNotIn("normalized_original_caption", body)
        self.assertNotIn("ai_eligible", body)

    def test_gemini_request_uses_api_key_prompt_text_and_timeout(self) -> None:
        gemini = self.nodes["Gemini Request"]
        self.assertEqual(gemini["onError"], "continueRegularOutput")
        self.assertIn("$env.GEMINI_API_KEY", gemini["parameters"]["url"])
        self.assertIn("$json.ai_prompt_text", gemini["parameters"]["jsonBody"])
        self.assertEqual(gemini["parameters"]["options"]["timeout"], 30000)

    def test_flow1_template_declares_required_env_metadata(self) -> None:
        required = set(self.flow["meta"]["requiresEnv"])
        self.assertEqual(
            required,
            {
                "GEMINI_API_KEY",
                "CONVEX_URL",
                "CONVEX_API_KEY",
                "SCRIPTS_PATH",
                "DATA_PATH",
                "DEFAULT_MARGIN",
                "DEFAULT_MARGIN_TYPE",
            },
        )


class N8NFlow3TemplateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        if not FLOW3_PATH.exists():
            raise unittest.SkipTest(f"Flow template missing: {FLOW3_PATH}")
        cls.flow = json.loads(FLOW3_PATH.read_text())
        cls.nodes = {node["name"]: node for node in cls.flow["nodes"]}

    def run_code_node(
        self,
        node_name: str,
        *,
        json_payload: dict,
        env: dict | None = None,
        linked_nodes: dict | None = None,
        items: list[dict] | None = None,
    ) -> dict:
        code = self.nodes[node_name]["parameters"]["jsCode"]
        script = f"""
const fn = new Function("$json", "$env", "$", "items", "console", {json.dumps(code)});
const linkedNodes = {json.dumps(linked_nodes or {})};
const logs = [];
function recordLog(...values) {{
  logs.push(values.map((value) => String(value)).join(" "));
}}
const consoleMock = {{
  log: recordLog,
  warn: recordLog,
  error: recordLog,
  info: recordLog,
  debug: recordLog,
  trace: recordLog,
}};
function $(name) {{
  const linked = linkedNodes[name];
  if (!linked) {{
    throw new Error(`Missing linked node: ${{name}}`);
  }}
  return {{
    first() {{
      return {{ json: linked.firstJson ?? linked.itemJson }};
    }},
    item: {{
      json: linked.itemJson ?? linked.firstJson,
    }},
  }};
}}
const result = fn(
  {json.dumps(json_payload)},
  {json.dumps(env or {})},
  $,
  {json.dumps(items or [{"json": json_payload}])},
  consoleMock,
);
process.stdout.write(JSON.stringify({{ result, logs }}));
"""
        try:
            completed = subprocess.run(
                ["node", "-e", script],
                check=True,
                capture_output=True,
                text=True,
                cwd=ROOT,
                timeout=10,
            )
        except subprocess.CalledProcessError as exc:
            self.fail(
                "Node code execution failed with "
                f"return code {exc.returncode}\nSTDOUT:\n{exc.stdout}\nSTDERR:\n{exc.stderr}"
            )
        except subprocess.TimeoutExpired as exc:
            stdout = exc.stdout.decode() if isinstance(exc.stdout, bytes) else exc.stdout
            stderr = exc.stderr.decode() if isinstance(exc.stderr, bytes) else exc.stderr
            self.fail(
                "Node code execution timed out after 10s\n"
                f"STDOUT:\n{stdout}\nSTDERR:\n{stderr}"
            )
        return json.loads(completed.stdout)

    def test_flow3_template_contains_expected_nodes(self) -> None:
        expected = {
            "Webhook",
            "Validate Payload",
            "Payload Valid?",
            "Log Triggered",
            "Fetch Post From Convex",
            "Normalize Convex Post",
            "Already Posted?",
            "Status Publishable?",
            "Build Telegram Command",
            "Execute Telegram Post",
            "Normalize Telegram Result",
            "Telegram Success?",
            "Log Telegram Posted",
            "Facebook Deferred",
            "Mark Posted In Convex",
            "Normalize Convex Update",
            "Convex Updated?",
            "Log Convex Updated",
            "Record Publish Failure In Convex",
            "Normalize Publish Failure Record",
            "Log Failed",
            "Respond Success",
            "Respond Already Posted",
            "Respond Failure",
        }
        self.assertTrue(expected.issubset(self.nodes.keys()))

    def test_flow3_template_declares_required_env_metadata(self) -> None:
        required = set(self.flow["meta"]["requiresEnv"])
        self.assertEqual(required, {"CONVEX_URL", "CONVEX_API_KEY", "SCRIPTS_PATH"})

    def test_validate_payload_rejects_invalid_publish_webhook_bodies(self) -> None:
        result = self.run_code_node(
            "Validate Payload",
            json_payload={
                "body": {
                    "post_id": "",
                    "target_channel": "@target",
                    "photo_paths": "bad",
                    "caption": "Test",
                    "my_price": "not-a-number",
                    "facebook_enabled": "false",
                }
            },
        )
        payload = result["result"][0]["json"]
        self.assertEqual(payload["response_status_code"], 400)
        self.assertIn("invalid_publish_payload", payload["validation_error"])

    def test_validate_payload_rejects_empty_photo_arrays(self) -> None:
        result = self.run_code_node(
            "Validate Payload",
            json_payload={
                "body": {
                    "post_id": "post_123",
                    "target_channel": "@target",
                    "photo_paths": [],
                    "caption": "Test",
                    "my_price": 27,
                    "facebook_enabled": False,
                }
            },
        )
        payload = result["result"][0]["json"]
        self.assertEqual(payload["response_status_code"], 400)
        self.assertIn("photo_paths", payload["validation_error"])

    def test_normalize_convex_post_prefers_canonical_convex_fields(self) -> None:
        result = self.run_code_node(
            "Normalize Convex Post",
            json_payload={
                "data": {
                    "result": {
                        "_id": "post_123",
                        "status": "pending_review",
                        "target_channel": "@canonical",
                        "generated_caption": "Canonical caption",
                        "photo_paths": ["/tmp/a.jpg"],
                        "my_price": 31,
                        "facebook_enabled": True,
                    }
                }
            },
            linked_nodes={
                "Validate Payload": {
                    "firstJson": {
                        "post_id": "post_123",
                        "requested_target_channel": "@stale",
                        "requested_caption": "Stale caption",
                        "requested_photo_paths": ["/tmp/old.jpg"],
                        "requested_my_price": 99,
                        "requested_facebook_enabled": False,
                    }
                }
            },
        )
        payload = result["result"][0]["json"]
        self.assertEqual(payload["target_channel"], "@canonical")
        self.assertEqual(payload["caption"], "Canonical caption")
        self.assertEqual(payload["photo_paths"], ["/tmp/a.jpg"])
        self.assertEqual(payload["my_price"], 31)
        self.assertTrue(payload["facebook_enabled"])

    def test_build_telegram_command_keeps_caption_shell_safe(self) -> None:
        result = self.run_code_node(
            "Build Telegram Command",
            json_payload={
                "target_channel": "@target",
                "caption": "Line one\nLine 'two'",
                "photo_paths": ["/tmp/a.jpg"],
            },
            env={"SCRIPTS_PATH": "/tmp/scripts", "PYTHON_BIN": "python3.11"},
        )
        command = result["result"][0]["json"]["command"]
        self.assertIn("telegram_post.py", command)
        self.assertIn("--channel='@target'", command)
        self.assertIn("--photos='[\"/tmp/a.jpg\"]'", command)
        self.assertIn("Line one\nLine '\"'\"'two'", command)

    def test_normalize_telegram_result_surfaces_script_failures(self) -> None:
        result = self.run_code_node(
            "Normalize Telegram Result",
            json_payload={"stdout": "{\"success\": false, \"error\": \"runtime_error\", \"reason\": \"denied\"}", "stderr": "bad"},
            linked_nodes={
                "Build Telegram Command": {
                    "itemJson": {
                        "post_id": "post_123",
                        "target_channel": "@target",
                        "caption": "Caption",
                        "photo_paths": ["/tmp/a.jpg"],
                    }
                }
            },
        )
        payload = result["result"][0]["json"]
        self.assertFalse(payload["success"])
        self.assertEqual(payload["failure_reason"], "denied")
        self.assertEqual(payload["response_status_code"], 502)

    def test_normalize_publish_failure_record_returns_partial_failure(self) -> None:
        result = self.run_code_node(
            "Normalize Publish Failure Record",
            json_payload={
                "data": {
                    "result": {
                        "success": True,
                        "status": "failed",
                    }
                }
            },
            linked_nodes={
                "Normalize Convex Update": {
                    "firstJson": {
                        "post_id": "post_123",
                        "telegram_message_id": 456,
                        "failure_reason": "convex_mark_posted_failed",
                    }
                }
            },
        )
        payload = result["result"][0]["json"]
        self.assertFalse(payload["success"])
        self.assertEqual(payload["error"], "partial_failure")
        self.assertEqual(payload["status"], "failed")
        self.assertTrue(payload["reconciliation_recorded"])

    def test_flow3_template_emits_structured_publish_logs(self) -> None:
        self.assertIn("n8n.flow3.publish.triggered", self.nodes["Log Triggered"]["parameters"]["jsCode"])
        self.assertIn("n8n.flow3.publish.telegram_posted", self.nodes["Log Telegram Posted"]["parameters"]["jsCode"])
        self.assertIn("n8n.flow3.publish.convex_updated", self.nodes["Log Convex Updated"]["parameters"]["jsCode"])
        self.assertIn("n8n.flow3.publish.failed", self.nodes["Log Failed"]["parameters"]["jsCode"])

    def test_flow3_template_queries_and_mutates_convex(self) -> None:
        fetch_body = self.nodes["Fetch Post From Convex"]["parameters"]["jsonBody"]
        mutate_body = self.nodes["Mark Posted In Convex"]["parameters"]["jsonBody"]
        fallback_body = self.nodes["Record Publish Failure In Convex"]["parameters"]["jsonBody"]
        self.assertIn("posts:getById", fetch_body)
        self.assertIn("posts:markPosted", mutate_body)
        self.assertIn("posts:markPublishFailed", fallback_body)

    def test_flow3_template_uses_the_publish_webhook_path(self) -> None:
        webhook = self.nodes["Webhook"]["parameters"]
        self.assertEqual(webhook["httpMethod"], "POST")
        self.assertEqual(webhook["path"], "publish-post")


if __name__ == "__main__":
    unittest.main()
