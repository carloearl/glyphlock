export const ECLIPSE_PAGE = '/games/project-eclipse';
export const PLAY_URL = 'https://project-eclipse-9e79bd99.base44.app/play?station=party';
export const media = (name) => '/games/eclipse/' + name;

export const worlds = [
  { name: 'Corona Watch', day: 'Day zero', image: 'corona-watch', title: 'The last live feeder', detail: 'The nursery lift reverses. An orange service car rolls downhill. Both crews call the weather station for power, and your switchboard has one live feeder.', objective: 'Recover the brake recorder.' },
  { name: 'Ashfall Basin', day: 'Day two', image: 'ashfall', title: 'The ninth carriage', detail: 'Tovan coupled nine passenger cars before the furnace tunnel. The manifest accounts for eight. Listen to the weight on the last set of wheels.', objective: 'Steal the freight manifest.' },
  { name: 'Frostline Ridge', day: 'Day four', image: 'frostline', title: 'A voice on both ends', detail: 'The listening post has a recording of Ione Rill from a shift she never worked. Two channels carry her voice. Only one woman stops to take a breath.', objective: 'Recover the voice spool.' },
  { name: 'Violet Mire', day: 'Day six', image: 'mire', title: 'Three knocks', detail: 'There is water above Shelter 8 and someone holding the hatch shut from below. Ione remembers the knock her children know.', objective: 'Carry the reserve battery to the shelter.' },
  { name: 'Gilded Dunes', day: 'Day seven', image: 'dunes', title: 'The return ticket', detail: 'The glass in the dunes used to be rail. At the end of the Crown line a receiver answers its own distress calls. Your train still needs a route home.', objective: 'Return the pilot key.' },
];

export const captures = [
  { image: 'watch-capture', title: 'The switchboard at Corona Watch', description: 'First-person story scene. Tune the receiver before the shadow reaches the station.' },
  { image: 'rail-capture', title: 'On foot at the array', description: 'A first-person field assignment. Cross the rail yard and recover the brake recorder.' },
  { image: 'ashfall-capture', title: 'On the manifest trail', description: 'Phone-sized field capture in Ashfall Basin, where the crew traces the lost carriage.' },
  { image: 'frost-capture', title: 'Beneath the relay', description: 'Phone-sized field capture in Frostline Ridge during the voice spool assignment.' },
  { image: 'crew-capture', title: 'The crew takes its turn', description: 'A tactical encounter seen from the operator’s position. Inspect enemy intent and choose a command.' },
];
