from __future__ import annotations

import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FLOW_PATH = ROOT / "n8n" / "flows" / "flow1_ingest_template.json"


class N8NFlowTemplateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        if not FLOW_PATH.exists():
            raise unittest.SkipTest(f"Flow template missing: {FLOW_PATH}")
        cls.flow = json.loads(FLOW_PATH.read_text())
        cls.nodes = {node["name"]: node for node in cls.flow["nodes"]}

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

    def test_build_review_payload_captures_phase_two_fallback(self) -> None:
        code = self.nodes["Build Review Payload"]["parameters"]["jsCode"]
        self.assertIn("$env.DEFAULT_MARGIN_TYPE", code)
        self.assertIn("$env.DEFAULT_MARGIN", code)
        self.assertIn("const pricingType = config.pricing_type || defaultPricingType", code)
        self.assertIn("generated_caption: post.original_caption", code)
        self.assertIn("status: 'pending_review'", code)
        self.assertIn("ai_failed: true", code)
        self.assertIn("failure_reason: 'phase_2_gemini_deferred'", code)
        self.assertIn("pricingFormula = 'unpriced'", code)
        self.assertIn("case 'fixed'", code)
        self.assertIn("case 'percentage'", code)
        self.assertIn("case 'same'", code)

    def test_flow1_template_emits_structured_logging_events(self) -> None:
        trigger_code = self.nodes["Log Triggered"]["parameters"]["jsCode"]
        fallback_code = self.nodes["Log AI Fallback"]["parameters"]["jsCode"]
        saved_code = self.nodes["Log Saved To Review"]["parameters"]["jsCode"]
        self.assertIn("n8n.flow1.ingest.triggered", trigger_code)
        self.assertIn("n8n.flow1.ingest.ai_fallback", fallback_code)
        self.assertIn("n8n.flow1.ingest.saved_to_review", saved_code)
        self.assertIn("console.log(JSON.stringify", trigger_code)
        self.assertIn("console.log(JSON.stringify", fallback_code)
        self.assertIn("console.log(JSON.stringify", saved_code)

    def test_flow1_template_writes_to_posts_create(self) -> None:
        body = self.nodes["Save To Convex"]["parameters"]["jsonBody"]
        self.assertIn("posts:create", body)

    def test_flow1_template_declares_required_env_metadata(self) -> None:
        required = set(self.flow["meta"]["requiresEnv"])
        self.assertEqual(
            required,
            {
                "CONVEX_URL",
                "CONVEX_API_KEY",
                "SCRIPTS_PATH",
                "DATA_PATH",
                "DEFAULT_MARGIN",
                "DEFAULT_MARGIN_TYPE",
            },
        )


if __name__ == "__main__":
    unittest.main()
