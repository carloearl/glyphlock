// The train carried a second, handwritten manifest. Tower and field
// fragments share a single per-pilot collection with one-time rewards.
/** @type {Array<[string,string,string,number|null,number|null,string]>} */
const fares = [
  ['tin','Lunch tin','Behind the Armory, listen for cutlery.',0,20.4,'A dent in the lid fits the missing brake lever. Tovan had been eating on the job again.'],
  ['duet','Two fares','Stand at the rail behind the Exchange.',0,-22,'Both tickets bear the same name. A child has added “and my little brother” in pencil.'],
  ['bells','The late bell','Look past the Vault, where the rail turns.',15.4,14.5,'The last bell has a second clapper. It sounds twice when the power drops.'],
  ['blue','Blue chalk','Look along the outer rail behind the Launch Gate.',-20.8,0,'A chalk arrow points away from the lifts. Under the arrow, a small hand has written NINE.'],
  ['braid','A copper braid','A length of cable fell behind the Forge.',20.2,-1,'A medic braided these strands by hand. There was enough copper to call the platform once.'],
  ['root','Under the dial','Check the foot of the central tower on its Armory side.',0,4.15,'The clock has a service hatch. On the inside, someone scratched “count the wheels, not the names.”'],
  ['mist','Fog signal','Out past the dry dock, beside the rail.',-15,15.3,'A rail worker wired a fog signal into a Titan. Every machine on the platform heard it and turned east.'],
  ['orbit','The last seat','Walk the railing beyond the star chart.',-15.1,-15.1,'The conductor gave up her seat so the last child could see the sun. Her name was Ada.'],
  ['key','Ada’s carbon copy','Enter the departure time at the Observatory.',null,null,'The ninth car was a refuge. Ada erased its entry so the Array would stop sending the occupied car back into danger.'],
  ['field1','Half a dial','Corona Watch · search away from the track.',null,null,'A clock face reads 12:04. On the back the conductor engraved a timetable by hand.'],
  ['field2','Extra axle','Ashfall · look outside the freight line.',null,null,'Tovan counted an extra pair of wheels. The children had tied a wooden toy to the train.'],
  ['field3','A live breath','Frostline · find the gold carrier.',null,null,'The machine repeated every word. It left out the little laugh between them.'],
  ['field4','Dry socks','Violet Mire · trace the old shelter perimeter.',null,null,'Nine pairs hang above the flood mark on a warm pipe. Someone mended every heel.'],
  ['field5','The fare home','Gilded Dunes · sweep the outer ruins.',null,null,'A ticket is punched for 12:05. The conductor always expected you to make it.'],
];
export const MARKS=fares.map(([id,name,hint,x,z,text])=>({id,name,hint,x,z,text}));
export const TOWER_MARKS = MARKS.filter(m=>m.x!==null);
export const CASES = [
  ['Corona Watch','Catch the runaway','A brake signal survived the blackout. Close the two track circuits before the second pulse fades.','The recorder lists nine brake checks. Only eight cars answered the station.'],
  ['Ashfall Basin','The missing carriage','Read the axle weights. Find the passenger car that the freight ledger calls empty.','The missing carriage is warm. A service line leads to the Frostline archive.'],
  ['Frostline Ridge','Find a living voice','Watch the signal meters. A copy repeats exactly. Follow the channel that changes with each breath.','A boy describes water above the ceiling. Ione recognizes the overflow pipe at Shelter 8.'],
  ['Violet Mire','A light under water','Carry the battery through the floodplain. Recharge it before it runs dry.','The pump is running. Ada checks the platform one last time before calling for a pilot.'],
  ['Gilded Dunes','Bring them home','Take the pilot key and board your Titan. Its weight can release the two rail locks.','The route to Meridian is open. The return train can move again.'],
].map(([place,title,brief,report])=>({place,title,brief,report}));
export const ORDERS = [
  {id:'medic',name:'Night Watch',detail:'Rill restores 28 health when you pick up the cargo.',need:0},
  {id:'courier',name:'Rail Runner',detail:'Tovan extends timed crossings by 50%.',need:2},
  {id:'signal',name:'Signal Keeper',detail:'Reveal the hidden field fragment’s distance and bearing.',need:4},
];
export function discovered(p) {
  return MARKS.filter(m=>p?.meridian?.marks?.[m.id]===true);
}
export function orderFor(p) {
  return ORDERS.find(o=>o.id===p?.meridian?.order && discovered(p).length>=o.need)?.id || 'medic';
}
export function tuneOrder(p,id) {
  if(!ORDERS.some(o=>o.id===id && discovered(p).length>=o.need))return p;
  return {...p,meridian:{...p.meridian,order:id}};
}
export function recoverMark(p,id) {
  if(!MARKS.some(m=>m.id===id)||p.meridian?.marks?.[id])return p;
  const meridian={...p.meridian,marks:{...p.meridian?.marks,[id]:true}};
  const count=discovered({meridian}).length;
  const bonus=count===MARKS.length?20:count===8?10:0;
  return {...p,meridian,parts:Math.max(0,Math.floor(Number(p.parts)||0))+2+bonus};
}
export function solveDial(p,digits) {
  return digits==='1204'?recoverMark(p,'key'):p;
}
export function entryAt(world,choice) {
  return [
    choice==='tovan'?'Tovan held the train. Ione walked every patient downstairs.':'Ione has the lift. Tovan is dragging a hand brake down the grade.',
    'Tovan · My ledger ends at eight. There was a ninth set of wheels.',
    'Ione · They copied my voice. Listen for the breath between words.',
    'Ione · Keep that battery warm. My boys know the sound of the hatch.',
    'Tovan · Take the heavy frame. I need its weight on the locks.'
  ][world-1];
}

// Field routes can be played from the Tower without resolving the squad
// encounters. Only a story expedition can award tactical salvage.
export function routeDone(p,world) {
  return Boolean(p?.meridian?.routes?.[world]||p?.partyExpedition?.fieldJobs?.[world]);
}
export function routeOpen(p,world) {
  if(!Number.isInteger(world)||world<1||world>CASES.length)return false;
  return world===1||routeDone(p,world)||routeDone(p,world-1)||p?.partyExpedition?.cleared>=2*(world-1);
}
export function clearRoute(p,world) {
  if(!routeOpen(p,world)||routeDone(p,world))return p;
  return {...p,meridian:{...p.meridian,routes:{...p.meridian?.routes,[world]:true}}};
}
