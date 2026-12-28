# Sinusengine

Moteur génératif fondé sur une seule fonction : `a · sin(2πft + p)`. Sans dépendance.

```js
import { sample } from "@masterservices/sinusengine/core";
import { ellipse, shapeToSvg } from "@masterservices/sinusengine/shape";
import { poseAt } from "@masterservices/sinusengine/motion";
import { layoutText, SinusFont } from "@masterservices/sinusengine/typography";
```

Polices : `@masterservices/sinusengine/fonts/literata.snf` et `inter.snf`.

Logiciel propriétaire, tous droits réservés : voir `LICENSE`. Les polices restent sous SIL Open Font License 1.1 : voir `fonts/`.
