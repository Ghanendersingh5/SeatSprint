export const routes=[
 ['Delhi','Jaipur','07:30','13:00',650,'Aravali Express'],
 ['Delhi','Jaipur','16:15','21:30',790,'Pink City Line'],
 ['Delhi','Chandigarh','09:00','14:00',590,'Shivalik Express'],
 ['Delhi','Rishikesh','11:30','17:15',720,'Ganga Line'],
 ['Jaipur','Delhi','13:30','19:00',650,'Aravali Express'],
 ['Chandigarh','Delhi','16:30','21:30',590,'Shivalik Express'],
 ['Rishikesh','Delhi','08:15','14:00',720,'Ganga Line']
].map(([from,to,start,end,fare,name],i)=>({from,to,start,end,fare,name,id:'SS'+(101+i)}))
export const dateAt=(offset=0,now=Date.now())=>new Date(now+19800000+offset*86400000).toISOString().slice(0,10)
export const departure=(trip,day)=>Date.parse(day+'T'+trip.start+':00+05:30')
