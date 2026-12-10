import json
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import app as flask_app  # noqa: E402
import mandi_service  # noqa: E402


class FlaskMandiEndpointTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = flask_app.app.test_client()

    def setUp(self):
        with mandi_service._lock:
            mandi_service._cache.clear()
            mandi_service._rate_buckets.clear()

    def test_01_missing_credentials_returns_honest_flag(self):
        with mock.patch.dict(os.environ, {"DATA_GOV_API_KEY": ""}, clear=False):
            r = self.client.get("/api/mandi?state=Karnataka")
            self.assertEqual(r.status_code, 200)
            data = r.get_json()
            self.assertFalse(data["ok"])
            self.assertEqual(data["mode"], "credentials_missing")
            self.assertEqual(data["records"], [])

    def test_02_validation_rejects_bad_filter_or_limit(self):
        r_bad_state = self.client.get("/api/mandi?state=Karnataka<script>")
        self.assertEqual(r_bad_state.status_code, 400)
        self.assertEqual(r_bad_state.get_json()["errorCode"], "invalid_input")

        r_bad_lim = self.client.get("/api/mandi?limit=abc")
        self.assertEqual(r_bad_lim.status_code, 400)
        self.assertEqual(r_bad_lim.get_json()["errorCode"], "invalid_input")

    def test_03_live_agmarknet_normalization_market_filter_and_cache(self):
        fake_payload = json.dumps(
            {
                "records": [
                    {
                        "commodity": "Sunflower/Sunflower Seed",
                        "variety": "Local",
                        "grade": "FAQ",
                        "state": "Karnataka",
                        "district": "Bagalkot",
                        "market": "Hungund APMC",
                        "min_price": "7700",
                        "max_price": "7700",
                        "modal_price": "7700",
                        "arrival_date": "10/12/2026",
                    }
                ]
            }
        )
        with mock.patch.dict(os.environ, {"DATA_GOV_API_KEY": "test_dummy_secret_value_123"}, clear=False):
            with mock.patch.object(mandi_service, "_perform_https_get", return_value=(200, fake_payload)) as m_get:
                r1 = self.client.get(
                    "/api/mandi?state=Karnataka&district=Bagalkot&market=Hungund+APMC&commodity=Sunflower&limit=5"
                )
                self.assertEqual(r1.status_code, 200)
                d1 = r1.get_json()
                self.assertTrue(d1["ok"])
                self.assertEqual(d1["mode"], "live_daily_mandi")
                self.assertEqual(len(d1["records"]), 1)
                self.assertEqual(d1["records"][0]["mandi"], "Hungund APMC")
                self.assertEqual(d1["records"][0]["modalPrice"], 7700.0)
                called_url = m_get.call_args[0][0]
                self.assertIn("filters%5Bmarket%5D=Hungund+APMC", called_url)
                self.assertIn("limit=10", called_url)

                # Second identical call serves from cache without hitting upstream again
                r2 = self.client.get(
                    "/api/mandi?state=Karnataka&district=Bagalkot&market=Hungund+APMC&commodity=Sunflower&limit=5"
                )
                self.assertEqual(r2.status_code, 200)
                self.assertTrue(r2.get_json()["cached"])
                self.assertEqual(m_get.call_count, 1)

    def test_04_secret_redaction_and_upstream_error(self):
        fake_secret = "super_secret_data_gov_key_999"
        redacted = mandi_service.redact_secret(
            f"https://api.data.gov.in/resource/x?api-key={fake_secret}&format=json failed with {fake_secret}",
            fake_secret,
        )
        self.assertNotIn(fake_secret, redacted)
        self.assertIn("[REDACTED]", redacted)

        with mock.patch.dict(os.environ, {"DATA_GOV_API_KEY": fake_secret}, clear=False):
            with mock.patch.object(mandi_service, "_perform_https_get", return_value=(403, "Forbidden")):
                r = self.client.get("/api/mandi?state=Karnataka")
                self.assertEqual(r.status_code, 502)
                body = r.get_json()
                self.assertEqual(body["mode"], "upstream_error")
                self.assertEqual(body["upstreamStatus"], 403)
                self.assertNotIn(fake_secret, json.dumps(body))

    def test_05_rate_limiting_protects_quota(self):
        with mock.patch.dict(os.environ, {"DATA_GOV_API_KEY": ""}, clear=False):
            for _ in range(mandi_service.RATE_MAX_REQUESTS):
                r = self.client.get("/api/mandi", headers={"X-Forwarded-For": "203.0.113.99"})
                self.assertEqual(r.status_code, 200)
            blocked = self.client.get("/api/mandi", headers={"X-Forwarded-For": "203.0.113.99"})
            self.assertEqual(blocked.status_code, 429)
            self.assertEqual(blocked.get_json()["errorCode"], "rate_limited")
            self.assertIn("Retry-After", blocked.headers)
