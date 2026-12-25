// Everything specific to one trek. A new trek = one of these plus its data file (and its entry in data/previews.js).
(window.TREKS=window.TREKS||[]).push({
 id:'everest-base-camp',
 name:'Everest Base Camp',
 place:'Nepal',top:5644,days:'12 to 14 days',also:'Khumbu Sagarmatha EBC Lukla Himalaya',
 hook:'Up the valley of the Sherpas to the foot of the highest mountain on Earth.',
 intro:'Lukla to Kala Patthar, 60 km on foot',
 // scale: world units per km, ex: how much heights are stretched, base: km at the foot of the map
 // band: [valley floor, snow line] in km; face: which way close-ups like to look, in radians from north
 scale:1,ex:1.5,base:1.9,face:0,dem:'cop',lang:'ne',
 view:{wide:{x:.4,z:.6,y:2.2,az:-.20,el:.36,d:92},tall:{x:-1.5,z:-3,y:2.4,az:-.10,el:.50,d:46}},
 key:['ebc','namche','lukla','tengboche','kalapatthar','dingboche'],
 // night climbers: headlamps along this line
 climb:[[28.0043,86.8571],[27.9990,86.8640],[27.9925,86.8705],[27.9860,86.8770],[27.9800,86.8930],[27.9762,86.9060],[27.9700,86.9190],[27.9735,86.9255],[27.9742,86.9315],[27.9800,86.9290],[27.98498,86.9254],[27.98806,86.9252]],
 // stops follow the ids in data/…js "marks"
 stops:{
  lukla:['Lukla','लुक्ला',2845,'The trek starts with a landing. The runway is 527 m long, tilts uphill at nearly 12%, and ends at a wall, so there is one chance to get it right.'],
  phakding:['Phakding','फाक्दिङ',2610,'The first night is lower than the start. The trail drops to the Dudh Koshi, the “milk river”, named for the pale rock flour it carries down from the glaciers.'],
  bridge:['Hillary Bridge','हिलारी पुल',2860,'The last crossing of the Dudh Koshi before Namche, strung so thick with prayer flags that they hum in the wind. The hard climb begins on the far side.'],
  namche:['Namche Bazaar','नाम्चे बजार',3440,'The Sherpa capital, stacked in a horseshoe of terraces. Most people stay two nights so their blood can catch up with the altitude. There are bakeries to help.'],
  tengboche:['Tengboche','तेङबोचे',3867,'The monastery was founded in 1916, lost to an earthquake in 1934 and to fire in 1989, and rebuilt both times. Everest, Lhotse and Ama Dablam stand behind it.'],
  dingboche:['Dingboche','दिङबोचे',4410,'You are above the trees now. Low stone walls shelter potatoes and barley from wind and yaks. This is the second stop for acclimatising.'],
  thokla:['Thok La','थोक ला',4830,'At the top of a steep moraine the path goes quiet between stone cairns. They are memorials to climbers and Sherpas who died on Everest.'],
  lobuche:['Lobuche','लोबुचे',4940,'A handful of lodges beside the Khumbu Glacier. Nights are well below freezing, and each breath holds a little over half the oxygen it would at sea level.'],
  gorakshep:['Gorak Shep','गोरक्षेप',5164,'The last beds on the trail, at the edge of a sandy, frozen lakebed. The Swiss expedition of 1952 used this as its base camp.'],
  ebc:['Everest Base Camp','सगरमाथा आधार शिविर',5364,'A village of tents on moving ice, below the Khumbu Icefall. The surprise is that you can’t see the summit from here: the West Shoulder stands in the way.'],
  kalapatthar:['Kala Patthar','काला पत्थर',5644,'“Black rock”. Trekkers climb it in the dark to watch the first sun touch Everest. Published heights range from about 5,550 m to 5,644 m.']
 },
 peaks:[
  ['Everest','सगरमाथा',8849,27.98806,86.92521,'The highest point on Earth. Move the moon up and watch the South Col route: climbers leave for the summit at night, a slow string of headlamps.'],
  ['Lhotse','ल्होत्से',8516,27.9620,86.9325,'“South peak”, the fourth highest mountain, joined to Everest by the South Col. First climbed in 1956.'],
  ['Nuptse','नुप्त्से',7861,27.96737,86.88696,'“West peak”. Its long wall hides much of Everest from the valley below. First climbed in 1961.'],
  ['Ama Dablam','आमा दब्लम',6812,27.8621,86.86043,'“Mother’s necklace”. The ridges are her arms, and the hanging glacier is the pendant. First climbed in 1961.'],
  ['Pumori','पुमोरी',7161,28.01585,86.82735,'“Unmarried daughter”, a name given by George Mallory. Kala Patthar is a dark shoulder on its south ridge.'],
  ['Thamserku','थम्सेर्कु',6623,27.78997,86.78521,'The jagged wall that catches the last light above Namche. First climbed in 1964.'],
  ['Cholatse','चोलात्से',6440,27.91962,86.76518,'It rises straight above the lake at the foot of the Cho La. First climbed in 1982.']
 ]
});
