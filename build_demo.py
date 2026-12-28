from pathlib import Path
root = Path(__file__).parent
page = (root/"index.html").read_text(encoding="utf8")
page = page.replace("await fetch(", "await localRequest(").replace("<script>", "<script>\n"+(root/"offline.js").read_text(encoding="utf8"))
page = page.replace('<a href="/lab" target="_blank" rel="noopener">Race lab ↗</a>', '<button id="reset">Reset demo</button>')
page = page.replace('Demo trip', 'Offline demo').replace('Open a second tab from the address bar to try another passenger.', 'Data stays in this browser. Reset demo clears all local seats.').replace('Offline · retrying…','Offline storage unavailable. Open the downloaded file in Chrome or Edge with local storage enabled.')
page = page.replace('</script>',"""$('reset').onclick=async()=>{
 if(!confirm('Clear all offline demo bookings in this browser?'))return;
 const db=await storeReady;
 const tx=db.transaction('trips','readwrite');
 tx.objectStore('trips').clear();
 tx.oncomplete=()=>location.reload();
};
</script>""")
(root/"SeatSprint-Demo.html").write_text(page, encoding="utf8")
