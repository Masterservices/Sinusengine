/* ===== FILM =====
   Un dessin animé devient une vidéo MP4 (H.264), écrite dans le navigateur, sans serveur.
   const mp4 = await Film.mp4({largeur:720, hauteur:720, secondes:4, dessine(contexte, t){…}}) */
Sinus.module("Film", [], function (Sinus) {
"use strict";
const { M, toile } = Sinus;
/* ---------- vidéo : chaque image est dessinée puis encodée en H.264, et rangée dans un MP4 écrit ici ---------- */
const o32=v=>[v>>>24&255,v>>>16&255,v>>>8&255,v&255],o16=v=>[v>>8&255,v&255],car=s=>[...s].map(c=>c.charCodeAt(0));
function boite4(t,...p){let L=p.map(q=>q instanceof Uint8Array?q:Uint8Array.from(q)),n=8+L.reduce((a,q)=>a+q.length,0),u=new Uint8Array(n),i=8;u.set(o32(n));u.set(car(t),4);L.forEach(q=>{u.set(q,i);i+=q.length;});return u;}
function mux(P,avcC,W,Hh,ips){let n=P.length,z4=[0,0,0,0],mat=[1,0,0,0,1,0,0,0,16384].flatMap((v,i)=>o32(i<8?v*65536:1073741824)),ech=1000,D=M.round(n/ips*ech),B=boite4,ent=B("ftyp",car("isom"),o32(512),car("isomiso2avc1mp41")),cles=[];P.forEach((p,i)=>{if(p[1])cles.push(i+1);});
let moov=d=>B("moov",B("mvhd",z4,z4,z4,o32(ech),o32(D),o32(65536),[1,0],new Uint8Array(10),mat,new Uint8Array(24),o32(2)),B("trak",B("tkhd",[0,0,0,3],z4,z4,o32(1),z4,o32(D),new Uint8Array(16),mat,o32(W*65536),o32(Hh*65536)),B("mdia",B("mdhd",z4,z4,z4,o32(ips),o32(n),[85,196,0,0]),B("hdlr",z4,z4,car("vide"),new Uint8Array(12),car("Sinus"),[0]),B("minf",B("vmhd",[0,0,0,1],new Uint8Array(8)),B("dinf",B("dref",z4,o32(1),B("url ",[0,0,0,1]))),B("stbl",B("stsd",z4,o32(1),B("avc1",new Uint8Array(6),[0,1],new Uint8Array(16),o16(W),o16(Hh),o32(4718592),o32(4718592),z4,[0,1],new Uint8Array(32),[0,24,255,255],B("avcC",avcC))),B("stts",z4,o32(1),o32(n),o32(1)),B("stss",z4,o32(cles.length),cles.flatMap(o32)),B("stsc",z4,o32(1),o32(1),o32(n),o32(1)),B("stsz",z4,z4,o32(n),P.flatMap(p=>o32(p[0].length))),B("stco",z4,o32(1),o32(d)))))));
let q=moov(0).length,t=P.reduce((a,p)=>a+p[0].length,0);return new Blob([ent,moov(ent.length+q+8),Uint8Array.from([...o32(t+8),...car("mdat")]),...P.map(p=>p[0])],{type:"video/mp4"});}
/* peint(c,t) dessine l'image à l'instant t (secondes) ; rend null si l'encodeur H.264 manque */
async function filme(W,Hh,ips,sec,peint,av){if(!self.VideoEncoder)return null;let cfg=null;for(let codec of["avc1.640028","avc1.4d0028","avc1.42e028","avc1.42001f"]){let c={codec,width:W,height:Hh,bitrate:M.min(12e6,W*Hh*ips*.28),framerate:ips,avc:{format:"avc"}};try{if((await VideoEncoder.isConfigSupported(c)).supported){cfg=c;break;}}catch(e){}}if(!cfg)return null;
let P=[],desc=null,pb=null,c=toile(W,Hh),E=new VideoEncoder({output:(k,m)=>{let d=new Uint8Array(k.byteLength);k.copyTo(d);P.push([d,k.type=="key"]);let q=m&&m.decoderConfig&&m.decoderConfig.description;if(q)desc=new Uint8Array(q.buffer?q.buffer.slice(q.byteOffset,q.byteOffset+q.byteLength):q);},error:e=>{pb=e;}}),n=M.round(sec*ips);E.configure(cfg);
for(let i=0;i<n;i++){peint(c,i/ips);let f=new VideoFrame(c,{timestamp:M.round(i*1e6/ips),duration:M.round(1e6/ips)});E.encode(f,{keyFrame:i%(ips*2)==0});f.close();if(av&&i%4==0)av(i/n);do await new Promise(r=>setTimeout(r));while(E.encodeQueueSize>3&&!pb);if(pb)throw pb;}
await E.flush();E.close();if(!desc||!P.length)return null;return mux(P,desc,W,Hh,ips);}
return {
  possible: () => !!self.VideoEncoder,
  /* dessine(contexte, t, canvas) est appelé pour chaque image ; t est en secondes. Rend un Blob MP4. */
  async mp4({ largeur = 720, hauteur = 720, images = 30, secondes = 4, dessine }, avance) {
    const L = largeur & ~1, l = hauteur & ~1;   // le format vidéo veut des côtés pairs
    const b = await filme(L, l, images, secondes, (c, t) => dessine(c.getContext("2d"), t, c), avance);
    if (!b) throw Error("ce navigateur ne sait pas écrire de vidéo. Essaie dans Chrome à jour");
    return b;
  }
};
});
