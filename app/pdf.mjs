// Printable ASCII ticket using the standard PDF Helvetica fonts.
export function ticketPDF(r,t,user){
 const clean=s=>String(s).replace(/[^a-zA-Z0-9 .#:'>-]/g,'')
 const line=(x,y,size,value,color='0.08 0.21 0.2')=>
  color+' rg BT /F '+size+' Tf '+x+' '+y+' Td ('+clean(value)+') Tj ET\n'
 const body='0.06 0.21 0.2 rg 0 238 520 88 re f\n'+
 line(26,286,20,'SeatSprint','1 1 1')+line(26,257,12,'DEMO TICKET   -   NOT VALID FOR TRAVEL','0.76 0.96 0.52')+
 line(26,201,22,r.from+'  to  '+r.to)+line(26,172,13,t.day+'    '+r.start+' - '+r.end+' IST    '+r.id+'    '+r.name)+
 line(26,126,14,'Passenger    '+user.name)+line(26,95,14,'Seat    S'+String(t.seat).padStart(2,'0')+'            Simulated fare   INR '+r.fare)+
 line(26,42,11,'Booking reference   '+t.ref)
 const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 520 326] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>','<< /Length '+body.length+' >>\nstream\n'+body+'endstream']
 let pdf='%PDF-1.4\n',xref='0000000000 65535 f \n'
 parts.forEach((p,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+p+'\nendobj\n'})
 return pdf+'xref\n0 6\n'+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF'
}
