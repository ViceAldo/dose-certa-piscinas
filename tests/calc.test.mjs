import assert from 'node:assert/strict';
import {
  volumeRectangular, volumeRound, volumeOval,
  bicarbonateGrams, chlorineProductGrams, liquidChlorineMl,
  cyaDilutionPercent, doseByVolume, LABEL_DOSES, minFreeChlorineForCya,
} from '../assets/js/calc.js';

const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} !~= ${b}`);

// Volume
near(volumeRectangular(12, 6, 1.4), 100800);
near(volumeRound(4, 1.2), 15072);
near(volumeOval(8, 4, 1.4), 35168);

// Alcalinidade: 17 g/1.000 L sobem 10 ppm -> 10.000 L, 60->100 ppm = 680 g (1,7) / 672 g (1,68)
near(bicarbonateGrams(10000, 60, 100), 672);
near(bicarbonateGrams(30000, 60, 100), 2016);
near(bicarbonateGrams(10000, 100, 100), 0);

// Cloro: +1 ppm em 1.000 L = 1,54 g (65%) / 1,79 g (56%); choque +10 ppm = ~15 g / ~18 g
near(chlorineProductGrams(1000, 0, 1, 65), 1.54, 0.01);
near(chlorineProductGrams(1000, 0, 10, 65), 15.4, 0.1);
near(chlorineProductGrams(1000, 0, 10, 56), 17.9, 0.1);
near(liquidChlorineMl(10000, 0, 1, 12), 83.3, 0.1);

// Cianúrico: 100 -> 40 ppm exige drenar 60%
near(cyaDilutionPercent(100, 40), 60, 0.01);
near(minFreeChlorineForCya(40), 3, 0.01);

// Doses de rótulo
near(doseByVolume(100000, LABEL_DOSES.aluminumSulfateG), 4000);
near(doseByVolume(100000, LABEL_DOSES.sodaAshWithSulfateG), 1600);
near(doseByVolume(10000, LABEL_DOSES.clarifierMaintenanceMl), 15);

console.log('Todos os testes de fórmula passaram.');
