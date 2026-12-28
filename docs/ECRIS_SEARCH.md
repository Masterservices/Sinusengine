# Recherche du prototype `ecris()`

Faite le 28 décembre 2026. **Résultat : `ecris()` est introuvable.** Un code de la page d'accueil de Modulo présente en revanche exactement le défaut décrit dans la spécification. Rien ne prouve qu'il s'agisse du même prototype.

La reconstruction attend l'accord de l'utilisateur. La grille 4×6 n'est pas considérée comme la définition du prototype.

## Où la recherche a porté

| Lieu | Étendue | `ecris()` |
|---|---|---|
| Dépôt Sinusengine | 1 branche, 11 commits, tous les fichiers de chaque version. Aucun tag, aucune pull request, aucun fork, aucune réécriture d'historique depuis la création | Absent, sauf dans nos propres documents |
| 14 artefacts antérieurs au projet | 70 fichiers, 23 millions de caractères, blocs encodés compris : Modulo, Perseo, Vitrine, Arcado, Avion, Saute-lune, Planète, Ombre, Houle, Accent juste, Bavardo, Sinuo, Ondulo, Suivi des projets GitHub | Absent |

Recherche sans tenir compte des majuscules ni des accents. Les mots proches trouvés n'ont pas de rapport avec le dessin de lettres : `ecrit()` enregistre des données, `ecritSVG()` exporte un dessin, `aEcrire()` choisit des mots de vocabulaire, « ÉCRIS » apparaît dans des consignes de jeu.

**Non examinés :**

- les autres dépôts GitHub du compte ;
- les versions antérieures des artefacts : seule la version actuelle est lisible ;
- les conversations Claude passées, l'ordinateur et le téléphone de l'utilisateur.

## Éléments retrouvés

Chemins dans l'artefact [Modulo](https://claude.ai/artifact/L5qBqLvsaGB3AscfWcLv1J).

### 1. Le défaut décrit : `index.html`, ligne 96

```js
const trace = t => { X.clearRect(0, 0, 444, 132); [..."MODULO"].forEach((k, i) => Perseo.lettre(X, k, 40 + i * 72, 68 + S(t, 1.6, 8, -i * .8), 72, 17, C[i])); };
```

`S(t, 1.6, 8, -i * .8)` est calculé **une fois par lettre**, puis ajouté à la hauteur `y` de toute la lettre. Tous ses points montent et descendent ensemble : c'est un déplacement global, pas une déformation. `S` est la formule de `noyau.js`, avec une fréquence en radians.

### 2. La grille : `modules/perseo.js`, ligne 407

```js
const GLY={A:"062046 1434",B:"060030414233033344453606",C:"~4130100105163645",D:"0600204145260600",E:"40000646 0333",F:"400006 0333",G:"~41301001051636454323",H:"0006 4046 0343",I:"2026",J:"~3035261605",K:"0006 400346",L:"000646",M:"0600234046",N:"06004640",O:"~20100105163645413020",P:"06003041423303",Q:"~20100105163645413020 3446",R:"06003041423303 2346",S:"~413010010213334445361605",T:"0040 2026",U:"~000005163645454040",V:"002640",W:"0016233640",X:"0046 4006",Y:"002340 2326",Z:"00400646",0:"~20100105163645413020",1:"112026",2:"~0110304142330646",3:"~011030413223344445361605",4:"300444 3336",5:"40000333444536160505",6:"~4010020516364544330304",7:"004016",8:"~232211203132233445361605142322",9:"~4313020110304144364606","-":"1333","!":"2024 2626"};
```

Chaque paire de chiffres est un point : x de 0 à 4, y de 0 à 6. `~` annonce une ligne lissée. La même table, identique, se trouve dans 17 des 70 fichiers.

### 3. Le dessin d'une lettre : `modules/perseo.js`, lignes 409 et 207

```js
function lettre(X,k,x,y,t,ep,f){let g=GLY[k];if(!g)return 0;X.strokeStyle=f;X.lineWidth=ep;X.lineCap=X.lineJoin="round";g.split(" ").forEach(z=>{let l=z[0]=="~",p=[];z=z.replace("~","");for(let i=0;i<z.length;i+=2)p.push([(z[i]/4-.5)*.70,z[i+1]/6-.5]);if(l)p=fil(p,6);X.beginPath();p.forEach(q=>X.lineTo(x+q[0]*t,y+q[1]*t));X.stroke();});return .70*t;}
```

```js
fil=(P,n=8,z=0)=>{let O_=[],m=P.length,q=i=>z?P[(i+m)%m]:P[cl(i,0,m-1)];for(let i=0;i<(z?m:m-1);i++){let a=q(i-1),b=q(i),c=q(i+1),d=q(i+2);for(let j=0;j<n;j++){let t=j/n,u=t*t,v=u*t;O_.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*u+(3*b[k]-a[k]-3*c[k]+d[k])*v)));}}if(!z)O_.push(P[m-1]);return O_;}
```

`lettre()` ne contient aucune onde. `fil()` lisse une ligne en passant par ses points.

### 4. Autres usages

Affiche, `modules/perseo.js`, ligne 521 : une lettre sur deux est décalée vers le bas, l'autre vers le haut, sans onde.

```js
for(let p of[1,0])g.forEach((k,i)=>{if(k!=" ")lettre(X,k,x+i*e,y+(i&1?1:-1)*t_*.03+(p?t_*.055:0),t_,t_*.235,p?css(ton(f,so?.72:.80,1.15)):c);});
```

Décor de jeu, `modules/colline.js`, ligne 25 : la hauteur de chaque lettre suit la colline, elle aussi calculée une fois par lettre.

```js
for(let q=0;q<3;q++)g.forEach((k,i)=>{let x=W/2+(1.1+i*.9+(q-1)*L_-o)*e,u=J.cx*.34+(x-W/2)/e;if(x>-t&&x<W+t){let y=Ht*gy-e*.62-S(u,.8,.30*e,1.4);lettre(X,k,x,y-t*.42,t,t*.24,css(C.clair));}});
```

## Ce qui manque

- Le code de `ecris()` : ses paramètres, son résultat, sa façon d'appliquer l'onde.
- Le lien éventuel entre `ecris()` et `lettre()`, `GLY` ou le titre de Modulo.
- Les caractères pris en charge, et la preuve que le prototype utilisait bien cette grille.
- Des captures ou des exemples de son rendu.

**Hypothèse, non vérifiée :** `ecris()` pourrait être une version antérieure ou un autre nom du code du titre.

## Pistes pour le retrouver

1. L'historique des versions de l'artefact Modulo, s'il est proposé dans l'application Claude.
2. Les conversations Claude où Modulo, Perseo ou la spécification ont été écrits : chercher « ecris( ».
3. La conversation ChatGPT éventuelle qui a servi à rédiger la spécification.
4. Les autres dépôts GitHub, si l'utilisateur autorise leur lecture.

## Déformation globale et déformation locale

![Le mot « Sinus » : d'origine, déformé globalement, déformé localement](images/ecris-global-local.svg)

En rouge, le contour d'origine. L'effet est très amplifié pour être visible : environ sept fois le style `natural`.

- **Globale :** l'onde est calculée une fois par lettre. Tous les points reçoivent le même déplacement : la lettre bouge sans changer de forme.
- **Locale :** l'onde est calculée pour chaque point, selon sa place. Les parties bougent différemment : la forme change.

Mesures sur 24 instants d'un cycle, avec le code du titre de Modulo exécuté tel quel, et le style `natural` du moteur :

| | Titre de Modulo (M, O, D, U, L) | Style `natural` (M, O, g, é, i) |
|---|---|---|
| Déplacement propre aux points, une fois retiré celui de la lettre entière | 0 | 0,67 à 0,87 % du corps |
| Changement maximal de distance entre deux points | 0 | 6,8 à 7,0 % |

Dans le « é » du style `natural`, à un instant donné, les hauteurs changent ainsi, en part du corps :

| Contour | Du plus bas au plus haut |
|---|---|
| Extérieur | −0,80 à +0,80 % |
| Un second contour | −0,75 à +0,60 % |
| Le troisième | −0,77 à +0,29 % |

### Ce que le moteur ne fait pas

- **Il ne connaît pas les parties d'une lettre.** Une même onde continue traverse toute la lettre. Hampe, boucle, accent et empattement bougent différemment à cause de leur place, pas parce qu'ils ont leur propre réglage.
- **L'effet est limité** pour garder le texte lisible et empêcher les traits de se croiser.
- **Il déforme un contour rempli**, pas un trait tracé à la plume, comme `lettre()` le faisait.

### Ce que cela permet de conclure

Le défaut décrit, une seule valeur pour toute la lettre, n'existe pas dans le moteur. **Mais le besoin initial n'est pas considéré comme entièrement satisfait.** À préciser avant une éventuelle reconstruction :

1. Faut-il régler séparément chaque partie, par exemple la boucle sans la hampe ?
2. Faut-il partir d'un trait, comme un geste d'écriture, plutôt que d'un contour ?
3. L'onde doit-elle suivre le tracé, plutôt que la place dans le plan ?
4. Quelle force d'effet, et pour quel usage : titre, animation ou lecture ?

Cette piste est conservée : ce document, les extraits de code ci-dessus et `legacy/` ne seront pas supprimés.
