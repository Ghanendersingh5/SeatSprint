"""Launch a clean local server and race 100 riders for seat 1."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4
import os
import socket
import subprocess
import sys
import time
import httpx


def main():
    with TemporaryDirectory() as tmp:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1",0))
            port = sock.getsockname()[1]
        url = f"http://127.0.0.1:{port}"
        server = subprocess.Popen([sys.executable,"-m","uvicorn","booking:app","--port",str(port),
                                   "--log-level","error"],cwd=Path(__file__).parent,
                                  env=dict(os.environ,SEAT_DB=str(Path(tmp)/"rush.db"),HOLD_SECONDS="300"))
        try:
            with httpx.Client(base_url=url,trust_env=False,timeout=20) as client:
                for _ in range(100):
                    try:
                        if client.get("/health").is_success:
                            break
                    except httpx.ConnectError:
                        time.sleep(.1)
                else:
                    raise RuntimeError("Server failed to start")

                def attempt(_):
                    rider = {"X-Rider":uuid4().hex}
                    ref = uuid4().hex
                    result = client.post("/api/hold",headers=rider,json={"ref":ref,"seat":1})
                    if result.is_success:
                        client.post(f"/api/{ref}/pay",headers=rider).raise_for_status()
                    return result.status_code

                with ThreadPoolExecutor(20) as pool:
                    counts = Counter(pool.map(attempt,range(100)))
                states = client.get("/health").json()["counts"]
                print("100 riders | 20 workers | 1 seat",dict(counts),states)
                if counts != {200:1,409:99} or states != {"paid":1}:
                    raise RuntimeError("Expected exactly one booked seat")
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    main()
