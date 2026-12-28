import os
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch
from fastapi.testclient import TestClient

temp = tempfile.TemporaryDirectory()
os.environ["SEAT_DB"] = str(Path(temp.name)/"test.db")
import booking


class BookingAPI(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(booking.app)
        self.addCleanup(self.client.close)
        self.a = {"X-Rider": uuid4().hex}
        self.b = {"X-Rider": uuid4().hex}
        self.ref = uuid4().hex
        with booking.transaction() as (db, _):
            db.execute("DELETE FROM reservations")

    def claim(self, who=None, ref=None, seat=1):
        return self.client.post("/api/hold", headers=who or self.a,
                                json={"ref":ref or self.ref, "seat":seat})

    def change(self, action, who=None):
        return self.client.post(f"/api/{self.ref}/{action}",headers=who or self.a)

    def test_hold_retry_keeps_deadline(self):
        first = self.claim().json()["mine"]
        self.assertEqual(first,self.claim().json()["mine"])

    def test_single_hold(self):
        self.claim()
        self.assertEqual(self.claim(ref=uuid4().hex,seat=2).status_code,409)

    def test_ownership(self):
        self.claim()
        self.assertEqual(self.change("pay",self.b).status_code,404)
        self.assertEqual(self.claim(self.b,uuid4().hex).status_code,409)

    def test_expiration_boundary(self):
        deadline = self.claim().json()["mine"][0]["deadline"]
        with patch("booking.time.time",return_value=deadline):
            self.assertEqual(self.change("pay").status_code,409)
            self.assertEqual(self.claim(self.b,uuid4().hex).status_code,200)

    def test_release(self):
        self.claim()
        self.assertEqual(self.change("release").json()["seats"],{})
        self.assertEqual(self.claim().status_code,409)

    def test_payment_refund_retry(self):
        self.claim()
        for _ in range(2):
            self.assertEqual(self.change("pay").json()["seats"],{"1":"paid"})
        self.assertEqual(self.change("refund",self.b).status_code,404)
        for _ in range(2):
            self.assertEqual(self.change("refund").json()["seats"],{})
        self.assertEqual(self.change("pay").status_code,409)
        self.assertEqual(self.claim(self.b,uuid4().hex).status_code,200)

    def test_invalid_seat(self):
        for seat in [0,25,True]:
            self.assertEqual(self.claim(seat=seat).status_code,422)

    def test_pages(self):
        for path in ["/","/lab","/docs","/health","/openapi.json"]:
            self.assertEqual(self.client.get(path).status_code,200)
