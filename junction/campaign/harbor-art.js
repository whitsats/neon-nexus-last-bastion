import { linGrad, glow, edgeVignette } from './art-helpers.js';

// Rasterise once, at the arena's native 2x resolution. No animation time or
// random stream goes into the port; even the little wavelets are repeatable.
function sheet(w,h,scale) {
  const canvas=document.createElement('canvas');
  canvas.width=w*scale;canvas.height=h*scale;
  const c=canvas.getContext('2d');c.scale(scale,scale);
  return c;
}

function drawbridge() {
  const c=sheet(360,500,2);
  const rect=(x,y,w,h,color)=>{ c.fillStyle=color;c.fillRect(x,y,w,h); };
  const night='#152139',steel='#394a64',rust='#a45743',orange='#ff984b',lamp='#83fff0';
  // The steelwork uses stepped diagonals like the teeth on the lifting rack.
  const girder=(x,y,dx,dy,width,color)=>{
    const n=Math.max(Math.abs(dx),Math.abs(dy))/2;
    for(let i=0;i<=n;i++) rect(x+2*Math.round(i*dx/(2*n)),y+2*Math.round(i*dy/(2*n)),width,width,color);
  };
  rect(0,0,360,128,linGrad(c,0,0,0,128,[[0,'#3b2b52'],[.38,'#7c4e6b'],[.72,'#d4735e'],[1,'#f9a366']],'#45365b'));
  glow(c,180,82,96,'#ffe39858','#ffe39800');
  for(const [i,r] of [10,16,20,22,24,26,26,26,26,24,22,20,16,10].entries()) {
    rect(180-r,54+i*4,r*2,i>7?2:4,'#ffe8a6');
  }
  for(const [x,y,w] of [[70,62,44],[92,58,30],[194,76,50],[150,88,24],[232,46,24]]) {
    rect(x,y,w,2,'#ffc388');
  }
  // Two depths of warehouses, chimneys and lit warehouse windows.
  for(let i=0;i<24;i++) {
    const x=i*16,y=96-(i*17%7)*4;
    rect(x,y,14,126-y,'#69425b');
    if(i%5===2) rect(x+4,y-10,4,12,'#69425b');
    rect(x,110-i%4*4,16,26,steel);
    for(let j=0;j<3;j++) rect(x+2+j*4,114-i%4*4,2,2,j===i%3?'#ffc778':night);
  }
  rect(0,126,360,290,linGrad(c,0,126,0,414,[[0,'#295e82'],[.45,'#1a4263'],[1,'#112842']],'#1b4364'));
  glow(c,180,145,110,'#ffbf7533','#ffbf7500');
  for(let i=0;i<172;i++) {
    const x=2*(i*71%180),y=126+2*(i*53%142);
    rect(x,y,4+i%8*2,2,Math.abs(x-180)<42 && y<192?'#f0aa6e99':i%3?'#4d85a888':'#0f2c4299');
  }
  for(const side of [1,-1]) {
    c.save();if(side<0) { c.translate(360,0);c.scale(-1,1); }
    // Shore cranes. One hook is empty; the other lifts a corrugated crate.
    rect(0,114,64,20,night);rect(0,114,64,3,rust);
    girder(8,114,26,-78,8,night);girder(52,114,-18,-78,8,night);
    girder(12,112,24,-74,3,rust);girder(36,32,68,24,3,night);
    rect(0,54,114,13,night);rect(0,54,114,3,orange);rect(0,64,114,2,rust);
    for(let x=0;x<108;x+=16) {
      girder(x,56,8,8,2,rust);girder(x+8,64,8,-8,2,rust);
    }
    rect(26,40,20,16,night);rect(29,43,14,9,rust);rect(32,45,9,5,lamp);
    glow(c,36,47,12,'#83fff044','transparent');
    rect(36,30,4,4,orange);rect(82,64,20,6,rust);
    const hook=side===1?90:103;
    for(const x of [88,94]) rect(x,70,2,hook-70,night);
    rect(85,hook,14,8,night);rect(87,hook+2,10,4,orange);
    rect(91,hook+8,3,7,night);rect(86,hook+14,8,3,night);rect(85,hook+11,3,5,night);
    if(side===1) {
      girder(74,116,16,-12,2,night);girder(90,104,16,12,2,night);
      rect(69,116,44,23,night);rect(72,118,38,18,rust);rect(72,118,38,3,orange);
      for(let x=76;x<110;x+=6) rect(x,122,2,13,'#713c48');
    }
    // The two bascules meet at the centre, with hinge drums at the banks.
    rect(0,148,23,266,night);rect(5,148,9,266,steel);
    rect(6,148,16,88,rust);rect(10,152,8,84,night);
    girder(16,154,120,84,5,night);girder(16,154,120,84,2,'#ae7557');
    for(let i=1;i<=4;i++) rect(16+24*i,156+16*i,2,84-16*i,steel);
    rect(0,236,178,24,night);rect(0,236,178,4,rust);
    for(let x=20;x<174;x+=32) {
      girder(x,240,14,14,4,steel);girder(x+14,254,14,-14,4,steel);
    }
    for(const y of [154,246,356]) {
      glow(c,13,y+3,14,y===246?'#ff984b44':'#83fff044','transparent');
      rect(2,y-8,22,22,night);rect(5,y-5,16,16,rust);rect(8,y-2,10,10,night);
      rect(11,y+1,4,4,y===246?orange:lamp);
    }
    c.restore();
  }
  // Leave two open water lanes. Twin bolts and split sleepers distinguish
  // these loading rails from the wetland's wooden ties and the train sight.
  for(const x of [52,180,308]) {
    rect(x-24,154,48,260,night);rect(x-22,156,44,258,linGrad(c,x-22,0,x+22,0,[[0,'#1c2c42'],[.5,'#2d4361'],[1,'#1c2c42']],'#253750'));
    for(let y=158;y<414;y+=24) {
      rect(x-20,y,40,9,steel);rect(x-20,y+7,40,2,night);
      for(const d of [-1,1]) rect(x+17*d-1,y+2,2,2,'#c79e77');
    }
    for(const d of [-1,1]) {
      rect(x+d*11-2,154,4,260,'#53637b');rect(x+d*11-2,154,1.2,260,'#a6b1bf');
      rect(x+17*d-3,154,6,5,'#ffb470');
    }
  }
  edgeVignette(c,360,414,'#0b1221');
  rect(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#1c2b47'],[1,'#0e1729']],night));
  rect(0,414,360,2,'#f28a52');
  for(let x=-4;x<360;x+=16) girder(x,422,6,-6,4,'#f5ac55');
  for(let x=0;x<360;x+=40) {
    rect(x,428,38,48,steel);rect(x,428,38,2,'#7a8aa6');
    rect(x+3,434,3,3,night);rect(x+32,468,3,3,night);
    rect(x+10,478,18,2,'#66a8ab');
  }
  return c.canvas;
}

// Half-sprites on a two-unit pixel grid. The drone's open rotor rings and
// the brute's square riveted fists stay distinct at mobile display sizes.
const colors={k:'#281932',s:'#544260',b:'#93748e',a:'#83fff0',t:'#229eb4',
  w:'#fff8de',y:'#ffdc59',o:'#ff984b',r:'#c34e36',v:'#bd85ff',p:'#743bc2'};
function sprite(rows) {
  const n=rows.length,c=sheet(n,n,4);
  rows.forEach((row,y)=>{
    for(let x=0;x<row.length;x++) if(row[x]!=='.') {
      c.fillStyle=colors[row[x]];c.fillRect(x,y,1,1);c.fillRect(n-1-x,y,1,1);
    }
  });
  return c.canvas;
}

// Stepped iron drum with twelve teeth. The centre socket is painted live so
// an intact link, a frozen arm and an exposed core need no extra sprites.
function winch() {
  const c=sheet(48,48,4);
  for(let y=0;y<48;y++) for(let x=0;x<48;x++) {
    const dx=x-23.5,dy=y-23.5,r=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
    const tooth=Math.cos(12*angle);
    if(r>19 && (r>23 || tooth<.08)) continue;
    const key=r>22 || r>18 && tooth<.48?'k':r>19?dy<0?'y':'o':
      r>17?'k':r>15?dy<0?'o':'r':r>13?'k':r>10?dy<0?'b':'s':'k';
    c.fillStyle=colors[key];c.fillRect(x,y,1,1);
  }
  for(const x of [11,34]) for(const y of [11,34]) {
    c.fillStyle=colors.k;c.fillRect(x-1,y-1,5,5);
    c.fillStyle=colors.w;c.fillRect(x,y,3,2);
    c.fillStyle=colors.o;c.fillRect(x,y+2,3,1);
  }
  return c.canvas;
}

export function harborArt() {
  return {
    harbor:drawbridge(),
    winch:winch(),
    anchor:sprite([
      '.....kkkk...',
      '....kywwykkk',
      '....krookkkb',
      '....kkkkskba',
      '..kkkkbskkat',
      '..kyyokkkkkk',
      '..krrksbbbbb',
      '...kkskkkkkk',
      '....kkooykyw',
      '....kkrokkoo',
      '.....kkkkskk',
      '..k....kkskb',
      '.kyk...kkskb',
      '.kwyk..kkskb',
      'kyyyok.kkskb',
      'kkkokkkkkskb',
      '..kyokkkkskb',
      '..kkyoookskb',
      '...kkkyyyyoo',
      '.....kkkrooo',
      '.......kkkrr',
      '.........kkk',
      '...........k',
      '............'
    ]),
    // Split translucent-looking wings, striped abdomen and a repair cross.
    bee:sprite([
      '...........',
      '.....kk....',
      '.kkk..kk...',
      'kwwwk..kkkk',
      'kwaaak.kyww',
      'kaatakkyooy',
      '.ktakkokkkk',
      '..kkkrokaak',
      '.kaatkokttk',
      'kwaakkrokkk',
      'kaak.kkrooo',
      '.kk.kykkkkk',
      '...kkokppkw',
      '...kkykkkww',
      '..kk.koppkw',
      '.....kkkyyy',
      '.......kkkk',
      '........kyo',
      '.........kk',
      '..........k',
      '...........'
    ]),
    noise:sprite(['..kk.','k.ksk','kkbbk','.kskk','kkswk','.kkbk','k.bsk','..kk.','k...k']),
    'loop-drone':sprite([
      '...........',
      '.........kk',
      '.........ky',
      '..kkkk....k',
      '.kaawak.kkk',
      'katttakkyww',
      'kakkkakyoyy',
      'kak.kkkoooo',
      'ktktkskrkkk',
      'ktk.kkskkkk',
      'ktkkkakkkak',
      'kkattakkkwk',
      '.ktttkkrkkk',
      '..kkkkkoyyo',
      '..ktak.krro',
      '..kak...kkk',
      '...k....ktk',
      '.........ka',
      '.........kk',
      '..........k',
      '...........'
    ]),
    'dependency-brute':sprite([
      '..............',
      '....kkkk......',
      '....kbbk..kkkk',
      '....kskk.kbyww',
      '..kkkkkk.krooy',
      '.kywwyykkkroko',
      '.kooooykkssbkk',
      '.kokkokkbbbbbs',
      '.krsskkskkkkkk',
      '..kkkkkkkvvvww',
      '.kkkkkskkppvvv',
      'kbyyykkkkskkkk',
      'kyoooykkbkbbbb',
      'kokkokkkskskkk',
      'krssrkkkokkkvk',
      'kkkkkkkyokkvwp',
      'kbbsskkyokkwaw',
      'ksvvskkrokpvwp',
      'ksppskkkrkkpvk',
      'ksssskkkkrkkpk',
      'kbbsskkssbkkkk',
      'kkkkkkkbsskkss',
      '.kk.kkkbbbk.kk',
      '......ksssk...',
      '.....kkkkkkk..',
      '.....kyooork..',
      '.....kkkkkkk..',
      '..............'
    ])
  };
}
