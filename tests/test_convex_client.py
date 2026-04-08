from __future__ import annotations

import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib import error


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from _shared.convex_client import ConvexQueryError, query_exists_by_source_msg_id  # noqa: E402


class FakeResponse:
    def __init__(self, payload: dict[str, object]) -> None:
        self._payload = payload

    def read(self) -> bytes:
        return json.dumps(self._payload).encode("utf-8")

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        return None


class ConvexClientTests(unittest.TestCase):
    def test_query_exists_by_source_msg_id_returns_result_field(self) -> None:
        with patch("urllib.request.urlopen", return_value=FakeResponse({"result": True})) as mocked:
            exists = query_exists_by_source_msg_id("https://example.convex.cloud", "secret", "@source", 123)
        self.assertTrue(exists)
        self.assertTrue(mocked.called)

    def test_query_exists_by_source_msg_id_surfaces_http_error_payload(self) -> None:
        http_error = error.HTTPError(
            url="https://example.convex.cloud/api/query",
            code=400,
            msg="Bad Request",
            hdrs=None,
            fp=io.BytesIO(b'{"code":"InvalidArgs","message":"bad source tuple"}'),
        )
        with patch("urllib.request.urlopen", side_effect=http_error):
            with self.assertRaisesRegex(ConvexQueryError, "InvalidArgs: bad source tuple"):
                query_exists_by_source_msg_id("https://example.convex.cloud", "secret", "@source", 123)

    def test_query_exists_by_source_msg_id_surfaces_convex_error_payload(self) -> None:
        with patch("urllib.request.urlopen", return_value=FakeResponse({"code": "InvalidArgs", "message": "bad source tuple"})):
            with self.assertRaisesRegex(ConvexQueryError, "InvalidArgs: bad source tuple"):
                query_exists_by_source_msg_id("https://example.convex.cloud", "secret", "@source", 123)

    def test_query_exists_by_source_msg_id_rejects_invalid_payload(self) -> None:
        with patch("urllib.request.urlopen", return_value=FakeResponse({"unexpected": True})):
            with self.assertRaises(ConvexQueryError):
                query_exists_by_source_msg_id("https://example.convex.cloud", "secret", "@source", 123)


if __name__ == "__main__":
    unittest.main()
