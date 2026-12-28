import unittest
from seatsprint import Inventory, experiment
from pathlib import Path
from threading import Barrier
from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory


class BookingTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name)/"lab.db"

    def test_force_stale_read(self):
        inv = Inventory(self.path, 1)
        gate = Barrier(2, timeout=3)
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda r: inv.book(r, "unsafe", 0, gate.wait), ["A","B"]))
        self.assertEqual([r["seat"] for r in results], [1,1])
        self.assertEqual(len(inv.tickets()), 2)

    def test_same_rider_concurrently(self):
        inv = Inventory(self.path, 3)
        with ThreadPoolExecutor(8) as pool:
            results = list(pool.map(lambda _: inv.book("A","atomic",5),range(8)))
        self.assertEqual(sum(r["status"]=="replay" for r in results), 7)
        self.assertEqual(inv.tickets(), [("A",1)])

    def test_full(self):
        inv = Inventory(self.path, 1)
        inv.book("A","atomic",0)
        self.assertEqual(inv.book("B","atomic",0)["status"],"full")
        self.assertEqual(inv.book("A","atomic",0)["status"],"replay")

    def test_http_rush(self):
        run = experiment(self.path,"atomic",5,35,10,3)
        self.assertEqual((run["issued"],run["duplicates"]), (5,0))
        self.assertEqual(len(run["events"]),35)

    def test_serial_control(self):
        run = experiment(self.path,"unsafe",4,11,1,0)
        self.assertEqual((run["issued"],run["duplicates"]), (4,0))

    def test_more_seats_than_riders(self):
        run = experiment(self.path,"atomic",10,4,4,0)
        self.assertEqual(run["unique"],4)
