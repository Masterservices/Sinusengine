/* ===== ONDE =====
   Lit un dessin enregistré en sinus (.sin) et le fait naître onde par onde, comme une série de Fourier que l'on complète.
   Onde.montre(canvas, octets) ; Onde.dessine(canvas, octets) */
Sinus.module("Onde", [], function (Sinus) {
"use strict";
const { T, M, S, H, hy, PI, K, cl, so, N, ub } = Sinus;
/* n triplets (fréquence, amplitude, phase) de 8 bits -> tableau de nombres */
let pt = 0;
function dt(b, n) { const L = []; while (n--) { const a = b[pt + 1] / 255; L.push(b[pt], a * a * 1.6, b[pt + 2] * T / 256); pt += 3; } return L; }
/* ===== DECODEUR .sin : tracés = chaînes de cosinus (coins nets) ou séries de Fourier fermées ===== */
function uv(b){let v=0,s=1,c;do{c=b[pt++];v+=(c&127)*s;s*=128;}while(c>127);return v;}
function uc(b){pt+=2;return(b[pt-2]*256+b[pt-1])/65535*4-1;}
/* un cosinus tous les demi-tours : x(t)=milieu-demi.cos(t)+somme c(k).cos(k.t), extrémités exactes */
function sg(b,n,C,g){let L=[0,0],i=0,m=M.ceil(n*g);for(;i<n;i++){let v=(b[pt++]-128)/127;v*=M.abs(v)*C;if(i>=m)v=0;L.push(v);L[i&1]-=v;}return L;}
function sv(L,t){let v=0,k=0;for(;k<L.length;k++)v+=S(t,k,L[k],H);return v;}
/* lit un groupe de tracés et le verse dans un Path2D, q = finesse, g = part des harmoniques */
function lt2(b,P,V,q,g){let n=uv(b),i,j;while(n--){let f=b[pt++];if(f&2){let m=uv(b),x=uc(b),y=uc(b);P.moveTo(x*V,y*V);while(m--){let u=uc(b),v=uc(b),d=b[pt++],C=2*hy(u-x,v-y),A=sg(b,d>>4,C,g),B=sg(b,d&15,C,g);if(d&&g>0){let e=M.ceil((5+M.max(d>>4,d&15)*1.6)*q);for(i=1;i<e;i++){let t=i/e*PI,c=K(t);P.lineTo(((x+u-(u-x)*c)/2+sv(A,t))*V,((y+v-(v-y)*c)/2+sv(B,t))*V);}}P.lineTo(u*V,v*V);x=u;y=v;}}
else{let x=uc(b),y=uc(b),s=uc(b)+1,nx=b[pt++],ny=b[pt++],A=dt(b,nx),B=dt(b,ny);A.length=M.ceil(nx*g)*3;B.length=M.ceil(ny*g)*3;let e=cl(M.max(A[A.length-3]||1,B[B.length-3]||1)*9*q,48*q,1200);for(i=0;i<=e;i++){let t=i/e*T,u=(x+so(A,t)*s)*V,v=(y+so(B,t)*s)*V;i?P.lineTo(u,v):P.moveTo(u,v);}}if(!(f&1))P.closePath();}}
/* faux Path2D qui garde les points, pour l'analyse de Fourier */
function pl_(){let P={},L=P.L=[];P.moveTo=(x,y)=>L.push([[x,y]]);P.lineTo=(x,y)=>L[L.length-1].push([x,y]);P.closePath=()=>{L[L.length-1].z=1;};return P;}
function si(b,q,g,F){let N2=()=>F?pl_():new Path2D;pt=0;let w=uv(b),h=uv(b),V=M.max(w,h),n=uv(b),Y=[],O=[],i,e=b[pt++]/8;while(n--){let P=N2();lt2(b,P,e,q,g);Y.push(P);}n=uv(b);while(n--){let f=uv(b),o=[f];if(f&32){let m=uv(b),L=[];while(m--){let r=b[pt++],P=new Path2D;lt2(b,P,V,q,g);L.push([P,r]);}O.push([32,L]);continue;}o[1]=f&8?b[pt++]/255:1;if(f&1){o[2]="rgb("+b.slice(pt,pt+3)+")";pt+=3;}if(f&2){o[3]="rgb("+b.slice(pt,pt+3)+")";pt+=3;o[4]=(uc(b)+1)/8*V;}
/* 256 : dégradé linéaire, 512 : radial, 1024 : trame de points */
if(f&768){let p=[0,1,2,3].map(()=>uc(b)*V),s=[],k=b[pt++];while(k--){s.push([b[pt]/255,"rgb("+b.slice(pt+1,pt+4)+")"]);pt+=4;}o[6]=[f&512?2:1,p,s];}if(f&1024){o[6]=[3,(uc(b)+1)/8*V,b[pt++]/255];}/* 2048 : joint de la même couleur, pour ne laisser aucune fissure */if(f&2048)o[8]=b[pt++]/2e4*V;
if(f&128){o[7]=pm2(b,V,q);o[5]=pl2(o[7],1);O.push(o);continue;}
if(f&64){let k=[uc(b),uc(b),uc(b),uc(b)].map(v=>v*V),m=uv(b);o[5]=[];while(m--){let y=uv(b);o[5].push([Y[y],...k,uc(b)*V,uc(b)*V]);}}else{o[5]=N2();lt2(b,o[5],V,q,g);}O.push(o);}return[w,h,O];}
/* traits de plume : une courbe, une largeur, deux pointes affinées par un quart de sinus */
function pm2(b,V,q){let n=uv(b),R=[],i;while(n--){let x=uc(b),y=uc(b),w=b[pt]/255,t=b[pt+1],m,P=[[x*V,y*V]],L=0;pt+=2;w=w*w*.03*V;m=uv(b);while(m--){let u=uc(b),v=uc(b),d=b[pt++],C=2*hy(u-x,v-y),A=sg(b,d>>4,C,1),B=sg(b,d&15,C,1);let e=M.ceil((4+M.max(d>>4,d&15)*1.6)*q);for(i=1;i<e;i++){let t=i/e*PI,c=K(t);P.push([((x+u-(u-x)*c)/2+sv(A,t))*V,((y+v-(v-y)*c)/2+sv(B,t))*V]);}P.push([u*V,v*V]);x=u;y=v;}
P.map((p,i)=>{if(i)L+=hy(p[0]-P[i-1][0],p[1]-P[i-1][1]);p[2]=L;});P.map((p,i)=>{let s=L?p[2]/L:0,a=(t>>4)/30,c=(t&15)/30,A=P[M.max(0,i-1)],B=P[M.min(P.length-1,i+1)],g=hy(B[0]-A[0],B[1]-A[1])||1,k=w/2*N(H*M.min(1,a?s/a+.12:1))*N(H*M.min(1,c?(1-s)/c+.12:1));p[2]=s;p[3]=-(B[1]-A[1])/g*k;p[4]=(B[0]-A[0])/g*k;});P.l=L;R.push(P);}return R;}
/* contour rempli des traits, jusqu'à la part u du dessin (les plus importants d'abord) */
function pl2(R,u){let P=new Path2D,tt=0,i;R.map(r=>tt+=r.l+8);tt*=u;R.map(r=>{let f=u<1?cl(tt/(r.l+8)*1.0001,0,1):1;tt-=r.l+8;if(f<=0)return;let m=0;while(m<r.length-1&&r[m][2]<f)m++;P.moveTo(r[0][0]+r[0][3],r[0][1]+r[0][4]);for(i=1;i<=m;i++)P.lineTo(r[i][0]+r[i][3],r[i][1]+r[i][4]);for(i=m;i>=0;i--)P.lineTo(r[i][0]-r[i][3],r[i][1]-r[i][4]);P.closePath();});return P;}
/* couleur, dégradé ou trame, au moment de peindre */
function rem(X,o,z){let g=o[6];if(!g)return o[2];if(g[0]<3){let p=g[1],G=g[0]>1?X.createRadialGradient(p[0],p[1],0,p[0],p[1],p[2]):X.createLinearGradient(...p);g[2].map(s=>G.addColorStop(s[0],s[1]));return G;}
let c=document.createElement("canvas"),t=c.width=c.height=cl(M.round(g[1]*z),4,96),Y=c.getContext("2d"),r=M.sqrt(g[2]/PI/2)*t;Y.fillStyle="rgb(255,255,255)";Y.fillRect(0,0,t,t);Y.fillStyle=o[2];[[0,0],[1,0],[0,1],[1,1],[.5,.5]].map(p=>{Y.beginPath();for(let i=0;i<20;i++)Y.lineTo(p[0]*t+K(i*T/20)*r,p[1]*t+N(i*T/20)*r);Y.fill();});let m=X.createPattern(c,"repeat");m.setTransform(new DOMMatrix([g[1]/t,0,0,g[1]/t,0,0]));return m;}
/* dessine avec zoom z et décalage ox,oy en pixels */
function ds2(c,D,z,ox,oy,nu){let X=c.getContext("2d");/*@X*/X.setTransform(1,0,0,1,0,0);X.globalAlpha=1;X.fillStyle="rgb(255,255,255)";nu?X.clearRect(0,0,c.width,c.height):X.fillRect(0,0,c.width,c.height);let R=()=>X.setTransform(z,0,0,z,ox,oy),d=0;R();X.save();X.beginPath();X.rect(0,0,D[0],D[1]);X.clip();D[2].map(o=>{let f=o[0],P=o[5],r=f&4?"evenodd":"nonzero";if(f&32){if(d)X.restore();d=0;if(o[1].length){X.save();d=1;o[1].map(q=>X.clip(q[0],q[1]?"evenodd":"nonzero"));}return;}X.globalAlpha=o[1];X.lineJoin=X.lineCap=f&16?"round":"butt";if(!(f&16))X.lineJoin="miter";if(o[3]){X.strokeStyle=o[3];X.lineWidth=o[4];}if(o[2])X.fillStyle=rem(X,o,z);if(f&64)P.map(q=>{X.transform(...q.slice(1));X.fill(q[0],r);R();});else{if(o[2])X.fill(P,r);if(o[8]){X.strokeStyle=X.fillStyle;X.lineWidth=o[8];X.lineJoin="round";X.stroke(P);}if(o[3])X.stroke(P);}});if(d)X.restore();X.restore();}
/* ===== CONSTRUCTION ANIMEE : la plume trace, puis chaque forme part d'un point et reçoit un sinus de plus à la fois ===== */
const NM=48;
/* contour -> [n, ouvert, coefficients, x cumulés, y cumulés, harmoniques déjà ajoutées, table de sinus] */
let TS={};
function ts(n){if(!TS[n]){let t=TS[n]=new Float32Array(n),i=0;for(;i<n;i++)t[i]=N(i/n*T);}return TS[n];}
function se2(p,V){let o=!p.z,i,j=0,k,L=[0],C=[];if(o)p=p.concat(p.slice(0,-1).reverse());else p=p.concat([p[0]]);for(i=1;i<p.length;i++)L.push(L[i-1]+hy(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));let l=L[p.length-1],r=l/V,n=r<.05?32:r<.2?64:r<.8?128:256,W=ts(n),X=[],Y=[];for(i=0;i<n;i++){let d=l*i/n;while(j<p.length-2&&L[j+1]<d)j++;let u=(d-L[j])/(L[j+1]-L[j]||1),a=p[j],b=p[j+1];X.push(a[0]+(b[0]-a[0])*u);Y.push(a[1]+(b[1]-a[1])*u);}
for(k=0;k<=NM&&k<n/2;k++){let a=0,b=0,c=0,d=0,m=(k?2:1)/n;for(i=0;i<n;i++){let s=W[k*i%n],z=W[(k*i+n/4)%n];a+=X[i]*z;b+=X[i]*s;c+=Y[i]*z;d+=Y[i]*s;}C.push([a*m,b*m,c*m,d*m]);}return[n,o,C,new Float32Array(n).fill(C[0][0]),new Float32Array(n).fill(C[0][2]),0,W];}
function aj2(s,k,g,A,B){let n=s[0],c=s[2][k],W=s[6],i,a,b,d,e;if(!c)return;a=c[0]*g;b=c[1]*g;d=c[2]*g;e=c[3]*g;for(i=0;i<n;i++){let z=W[(k*i+n/4)%n],q=W[k*i%n];A[i]+=a*z+b*q;B[i]+=d*z+e*q;}}
function tr2(L,v){let P=new Path2D;L.map(s=>{if(s[7]){s[7].map((q,i)=>i?P.lineTo(q[0],q[1]):P.moveTo(q[0],q[1]));return P.closePath();}let e=v|0,A=s[3],B=s[4],i,m=s[1]?s[0]/2:s[0]-1;while(s[5]<e)aj2(s,++s[5],1,A,B);while(s[5]>e)aj2(s,s[5]--,-1,A,B);if(v>e&&s[2][e+1]){A=A.slice();B=B.slice();aj2(s,e+1,v-e,A,B);}P.moveTo(A[0],B[0]);for(i=1;i<=m;i++)P.lineTo(A[i],B[i]);if(!s[1])P.closePath();});return P;}
/* prépare les séries de tout le dessin */
function co2(b){let D=si(b,1,1,1),G=new Map(),V=M.max(D[0],D[1]),f=(P,V)=>{if(!G.has(P))G.set(P,P.L.filter(p=>p.length>1).map(p=>{let s=se2(p,V);/* un fond de page reste un rectangle */if(p.length<7&&[0,1].every(a=>p.every(q=>M.min(M.abs(q[a]),M.abs(q[a]-D[a]))<2)))s.push(p);return s;}));};D[2].map(o=>{let k=o[0];if(k&64)o[5].map(q=>f(q[0],2));else if(!(k&160))f(o[5],V);if(k&128)G.ink=1;});return[D,G];}
/* image à v sinus par contour, avec la part u de l'encre posée */
function im2(E,v,u){let G=new Map(),f=P=>{if(!G.has(P))G.set(P,tr2(E[1].get(P),v));return G.get(P);};return[E[0][0],E[0][1],E[0][2].map(o=>{let k=o[0];if(k&32)return o;if(k&128){if(u>=1)return o;if(u<=0)return 0;o=o.slice();o[5]=pl2(o[7],u);return o;}if(v<=0)return 0;o=o.slice();if(k&64)o[5]=o[5].map(q=>[f(q[0]),...q.slice(1)]);else{let s=E[1].get(o[5]);if(s.length==1&&s[0][7])o[1]*=M.min(1,v/2);o[5]=f(o[5]);}return o;}).filter(o=>o)];}
/* rythme : [sinus par contour, part d'encre] à l'instant t de 0 à 1 */
function ry(t,ink){let u=ink?cl((t-.26)/.74,0,1):t;return[u<=0?0:.02+(NM-.02)*M.pow(u,2.8),ink?cl(t/.5,0,1):1];}

const octets = b => typeof b == "string" ? ub(b) : b.sinus || b;   // texte base64, octets, ou dessin de Trait
/* place le dessin entier dans le canvas */
function pose(c, D, o = {}) {
  const d = o.nette === false ? 1 : devicePixelRatio || 1, W = c.clientWidth || c.width, k = o.largeur ? o.largeur / D[0] : W * d / D[0];
  c.width = M.max(1, M.round(D[0] * k)); c.height = M.max(1, M.round(D[1] * k)); if (!o.fixe) c.style.aspectRatio = D[0] + " / " + D[1];
  return k;
}
return {
  /* combien de formes et de sinus contient le dessin */
  lis(b) { b = octets(b); const D = si(b, 1, 1), P = si(b, 1, 1, 1); return { largeur: D[0], hauteur: D[1], formes: P[2].length, octets: b.length }; },
  /* finesse : 1 aperçu, 3 très lisse */
  dessine(canvas, b, { finesse = 2, transparent = false, ...o } = {}) { const D = si(octets(b), finesse, 1), k = pose(canvas, D, o); ds2(canvas, D, k, 0, 0, transparent); return canvas; },
  /* une lecture que l'on commande : joue(), arrete(), ondes(5), part(.5) */
  montre(canvas, b, { duree = 8, seul = true, fin = () => {}, ...o } = {}) {
    b = octets(b); const D = si(b, 2, 1), E = co2(b), k = pose(canvas, D, o); let t0 = 0, tourne = 0, vif = 1;
    const plein = () => ds2(canvas, D, k, 0, 0), a_ = u => ds2(canvas, im2(E, ...ry(u, E[1].ink)), k, 0, 0);
    const trame = t => { if (!tourne || !vif) return; t0 = t0 || t; const u = (t - t0) / duree / 1e3; if (u >= 1) { tourne = 0; plein(); fin(); return; } a_(u); requestAnimationFrame(trame); };
    const me = {
      joue() { t0 = 0; if (!tourne) { tourne = 1; requestAnimationFrame(trame); } }, arrete() { tourne = 0; plein(); }, ferme() { vif = 0; tourne = 0; },
      /* n sinus par contour, de 0 à 48 */
      ondes(n) { tourne = 0; n >= NM ? plein() : ds2(canvas, im2(E, n, 1), k, 0, 0); },
      part(u) { tourne = 0; u >= 1 ? plein() : a_(cl(u, 0, 1)); }, max: NM
    };
    if (seul) me.joue(); else plein();
    return me;
  }
};
});
