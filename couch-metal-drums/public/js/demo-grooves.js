/**
 * Authentic Genre Demo Grooves for all 13 Drum Kits
 * Each pattern returns { stepMs, length, onStep(step, helpers) }
 */

export function getDemoGrooveConfig(genreStyle) {
  switch (genreStyle) {
    case 'jazz':
      // 132 BPM Triplet Swing (12 slots/bar, 4 bars = 48 steps)
      return {
        stepMs: 151,
        length: 48,
        onStep: (s, { hit, hitVoice }) => {
          const bar = Math.floor(s / 12);
          const pos = s % 12;
          if (pos === 0 || pos === 6) hit('ride', 0.64, 'JAZZ SWING RIDE');
          else if (pos === 3 || pos === 9) hit('ride', 0.74, 'JAZZ SWING RIDE');
          else if (pos === 5 || pos === 11) hit('ride', 0.48, 'JAZZ SWING SKIP');

          if (pos === 3 || pos === 9) hitVoice('kick_l', 'hihat_chick', 0.62, 'JAZZ HI-HAT 2&4');
          if (pos === 0 || pos === 3 || pos === 6 || pos === 9) hit('kick_r', pos === 0 ? 0.30 : 0.22, 'JAZZ FEATHER KICK');
          else if ((bar === 1 && pos === 8) || (bar === 3 && pos === 2)) hit('kick_r', 0.74, 'JAZZ KICK BOMB');

          if (s === 0) hit('crash', 0.72, 'JAZZ CRASH');

          if ((bar === 0 && (pos === 2 || pos === 8)) || (bar === 1 && pos === 5) || (bar === 2 && (pos === 4 || pos === 11))) {
            hit('snare', 0.26, 'JAZZ GHOST');
          } else if ((bar === 0 && pos === 11) || (bar === 1 && pos === 11) || (bar === 2 && pos === 8)) {
            hit('snare', 0.68, 'JAZZ COMPING');
          }
          if (bar === 3) {
            if (pos === 6) hit('snare', 0.72, 'BEBOP FILL');
            if (pos === 8) hit('tom_high', 0.74, 'BEBOP FILL');
            if (pos === 9) hit('tom_mid', 0.70, 'BEBOP FILL');
            if (pos === 11) hit('tom_floor', 0.78, 'BEBOP FILL');
          }
        },
      };

    case 'rock':
      // 118 BPM Classic Stadium Rock (16th notes = 127 ms, 2 bars = 32 steps)
      return {
        stepMs: 127,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          if (s === 0) hit('crash', 0.94, 'ROCK CRASH');
          else if (s === 16) hitVoice('ride', 'china', 0.88, 'ROCK PAISTE 2002');
          else if (p % 2 === 0) hit(s >= 16 ? 'ride' : 'hihat', p % 4 === 0 ? 0.78 : 0.52, 'ROCK GROOVE');

          if (p === 0 || p === 7 || p === 8 || p === 10 || (s >= 16 && p === 14)) {
            hit('kick_r', p === 0 || p === 8 ? 0.94 : 0.78, 'LUDWIG 26" KICK');
          }
          if (p === 4 || p === 12) {
            if (!(s >= 28)) hit('snare', 0.94, 'ROCK BACKBEAT');
          }
          // Classic Bonham-style big tom fill on last beat of bar 2
          if (s === 28) hit('snare', 0.90, 'ROCK FILL');
          if (s === 29) hit('tom_high', 0.86, 'ROCK FILL');
          if (s === 30) hit('tom_mid', 0.88, 'ROCK FILL');
          if (s === 31) hit('tom_floor', 0.96, 'ROCK FILL');
        },
      };

    case 'fusion':
      // 116 BPM Syncopated Articulate Jazz-Rock Fusion (16th notes = 129 ms, 32 steps)
      return {
        stepMs: 129,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          if (s === 0) hit('crash', 0.82, 'FUSION CRASH');
          else if (s === 14) hitVoice('ride', 'china', 0.84, 'FUSION SPLASH');
          else if (p % 2 === 0) hit(s >= 16 ? 'ride' : 'hihat', p % 4 === 0 ? 0.72 : 0.45, 'FUSION RIDE/HAT');
          else if (p === 11) hitVoice('hihat', 'hihat_open', 0.62, 'FUSION HAT BARK');

          if (p === 0 || p === 3 || p === 10 || (s >= 16 && p === 6)) hit('kick_r', 0.84, 'FUSION KICK');
          if (p === 4 || p === 12) {
            if (s < 26) hit('snare', 0.88, 'FUSION BACKBEAT');
          } else if (p === 7 || p === 9 || p === 15) {
            if (s < 26) hit('snare', 0.25, 'FUSION GHOST');
          }
          // Fast articulate 3-tom linear fusion run
          if (s === 26) hit('snare', 0.78, 'FUSION RUN');
          if (s === 27) hit('tom_high', 0.82, 'FUSION RUN');
          if (s === 28) hit('tom_mid', 0.80, 'FUSION RUN');
          if (s === 29) hit('kick_r', 0.88, 'FUSION RUN');
          if (s === 30) hit('tom_floor', 0.86, 'FUSION RUN');
          if (s === 31) hit('snare', 0.94, 'FUSION RIMSHOT');
        },
      };

    case 'gospel':
      // 94 BPM Half-Time Gospel Chops (16th notes = 159 ms, 32 steps — explosive linear chops in bar 2)
      return {
        stepMs: 159,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          if (s === 0) hit('crash', 0.92, 'GOSPEL CRASH');
          else if (s === 16) hitVoice('ride', 'china', 0.92, 'GOSPEL SPLASH');
          else if (s < 24 && p % 2 === 0) hit('hihat', p % 4 === 0 ? 0.74 : 0.44, 'GOSPEL HAT');

          if (s < 24) {
            if (p === 0 || p === 3 || p === 10 || p === 11) hit('kick_r', 0.92, 'GOSPEL FAT KICK');
            if (p === 8) hit('snare', 0.96, 'GOSPEL CRACK');
            else if (p === 5 || p === 7 || p === 14) hit('snare', 0.28, 'GOSPEL GHOST');
          } else {
            // Iconic linear Gospel Chops burst (R-L-K-R-L-K-Splash-Crack!)
            if (s === 24) hit('tom_high', 0.88, 'GOSPEL CHOP');
            if (s === 25) hit('snare', 0.82, 'GOSPEL CHOP');
            if (s === 26) hit('kick_r', 0.94, 'GOSPEL CHOP');
            if (s === 27) hit('tom_mid', 0.88, 'GOSPEL CHOP');
            if (s === 28) hit('tom_floor', 0.92, 'GOSPEL CHOP');
            if (s === 29) hit('kick_l', 0.94, 'GOSPEL CHOP');
            if (s === 30) {
              hitVoice('ride', 'china', 0.90, 'GOSPEL CHOP');
              hit('kick_r', 0.90, 'GOSPEL CHOP');
            }
            if (s === 31) hit('snare', 0.98, 'GOSPEL CHOP');
          }
        },
      };

    case 'pop':
      // 120 BPM Crisp Modern Pop Groove (16th notes = 125 ms, 32 steps)
      return {
        stepMs: 125,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          if (s === 0) hit('crash', 0.84, 'POP CRASH');
          else if (s === 16) hitVoice('ride', 'china', 0.78, 'POP SPLASH');
          if (p % 2 === 0) hit('hihat', p % 4 === 0 ? 0.68 : 0.44, 'POP HAT');
          if (p === 14) hitVoice('hihat', 'hihat_open', 0.68, 'POP OPEN HAT');

          if (p === 0 || p === 6 || p === 8 || (s >= 16 && p === 11)) hit('kick_r', 0.90, 'POP KICK');
          if (p === 4 || p === 12) hit('snare', 0.90, 'POP SNARE+CLAP');
          if (p === 4 || p === 12) hitVoice('kick_l', 'hihat_chick', 0.48, 'POP TAMBOURINE');
          if (s === 30) hit('tom_high', 0.74, 'POP FILL');
          if (s === 31) hit('tom_floor', 0.82, 'POP FILL');
        },
      };

    case 'ambient':
      // 78 BPM Atmospheric Cinematic Pulse (8th notes = 384 ms, 16 steps)
      return {
        stepMs: 384,
        length: 16,
        onStep: (s, { hit, hitVoice }) => {
          if (s === 0) {
            hit('kick_r', 0.74, 'AMBIENT PULSE');
            hit('crash', 0.65, 'AMBIENT WASH');
          }
          if (s === 2 || s === 6 || s === 10 || s === 14) hit('ride', 0.42 + (s % 4) * 0.06, 'AMBIENT SHIMMER');
          if (s === 4) hit('snare', 0.54, 'AMBIENT ROOM');
          if (s === 7) hit('tom_high', 0.48, 'AMBIENT ECHO');
          if (s === 8) {
            hit('kick_l', 0.72, 'AMBIENT DEEP SUB');
            hitVoice('ride', 'china', 0.68, 'AMBIENT SIZZLE');
          }
          if (s === 11) hit('tom_mid', 0.52, 'AMBIENT ECHO');
          if (s === 12) hit('snare', 0.88, 'AMBIENT CROSS-STICK');
          if (s === 15) hit('tom_floor', 0.66, 'AMBIENT SWELL');
        },
      };

    case 'disco':
      // 124 BPM Classic 70s/80s Four-on-the-Floor Disco + Simmons Tom Fill (16th notes = 121 ms, 32 steps)
      return {
        stepMs: 121,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          // Pumping 4-on-the-floor kick
          if (p % 4 === 0) hit('kick_r', 0.92, 'DISCO 4/4 KICK');
          // Snare + HandClap on 2 & 4
          if (p === 4 || p === 12) {
            if (s < 28) hit('snare', 0.90, 'DISCO SNARE+CLAP');
          }
          // Iconic Disco offbeat open hi-hat ("boots-and-cats-and")
          if (p === 2 || p === 6 || p === 10 || p === 14) {
            if (s < 28) hitVoice('hihat', 'hihat_open', 0.76, 'DISCO OPEN HAT');
          } else if (p % 2 === 0 && s < 28) {
            hit('hihat', 0.46, 'DISCO CLOSED HAT');
          }
          // Tambourine / Cowbell spice
          if (s === 0) hit('crash', 0.80, 'DISCO CRASH');
          if (s >= 16 && s < 28 && (p === 0 || p === 6 || p === 12)) hitVoice('ride', 'china', 0.55, 'DISCO COWBELL');
          // Iconic Simmons SDS-5 laser tom fill!
          if (s === 28) hit('tom_high', 0.88, 'SIMMONS FILL');
          if (s === 29) hit('tom_high', 0.78, 'SIMMONS FILL');
          if (s === 30) hit('tom_mid', 0.86, 'SIMMONS FILL');
          if (s === 31) hit('tom_floor', 0.92, 'SIMMONS FILL');
        },
      };

    case 'acid':
      // 134 BPM Roland TR-909 Acid House / Techno (16th notes = 112 ms, 32 steps)
      return {
        stepMs: 112,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          // Driving 909 kick on every beat + extra techno pickup
          if (p % 4 === 0 || (s === 31)) hit('kick_r', 0.95, 'TR-909 ACID KICK');
          // Offbeat 909 Open Hat + 16th closed hats
          if (p === 2 || p === 6 || p === 10 || p === 14) {
            hitVoice('hihat', 'hihat_open', 0.80, 'TR-909 OPEN HAT');
          } else {
            hit('hihat', p % 2 === 0 ? 0.42 : 0.62, 'TR-909 HAT');
          }
          // 909 Clap/Snare on 2 & 4 + syncopated Rimshot
          if (p === 4 || p === 12) hit('snare', 0.90, 'TR-909 SNARE+CLAP');
          if (p === 3 || p === 11) hitVoice('kick_l', 'hihat_chick', 0.66, 'TR-909 RIMSHOT');
          // 909 Techno Ride on bar 2
          if (s === 0) hit('crash', 0.82, 'TR-909 CRASH');
          if (s >= 16 && p % 2 === 0) hit('ride', 0.56, 'TR-909 RIDE');
          if (s === 29) hit('tom_mid', 0.78, 'TR-909 TOM');
          if (s === 30) hit('tom_floor', 0.85, 'TR-909 TOM');
        },
      };

    case 'hiphop':
      // 140 BPM Half-Time Trap / TR-808 (16th notes = 107 ms, 32 steps)
      return {
        stepMs: 107,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          // Booming 808 sub kicks
          if (p === 0 || p === 7 || p === 10 || (s >= 16 && p === 14)) {
            hit('kick_r', p === 0 ? 0.96 : 0.86, 'TR-808 SUB KICK');
          }
          // Hard 808 Snare + Clap on beat 3 (step 8)
          if (p === 8) hit('snare', 0.96, 'TR-808 SNARE+CLAP');
          if (p === 15 && s < 16) hitVoice('ride', 'china', 0.68, 'TR-808 CLAP');
          // Trap ticking hi-hat with 16th rolls
          if (p % 2 === 0 || (p >= 11 && p <= 14) || (s >= 16 && (p === 5 || p === 6))) {
            hit('hihat', p % 4 === 0 ? 0.74 : 0.46, 'TR-808 TRAP HAT');
          }
          if (p === 6 && s < 16) hitVoice('hihat', 'hihat_open', 0.64, 'TR-808 OPEN HAT');
          // Iconic 808 Cowbell accents
          if (s === 16 || s === 22 || s === 28) hit('ride', 0.78, 'TR-808 COWBELL');
          if (s === 30) hit('tom_mid', 0.78, 'TR-808 TOM');
          if (s === 31) hit('tom_floor', 0.86, 'TR-808 TOM');
        },
      };

    case 'funk':
      // 106 BPM Classic 70s Funk Breakbeat (16th notes = 141 ms, 32 steps)
      return {
        stepMs: 141,
        length: 32,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 16;
          if (p === 0 || p === 2 || p === 10 || (s >= 16 && p === 13)) hit('kick_r', p === 0 ? 0.92 : 0.80, '70s FUNK KICK');
          if (p === 4 || p === 12) hit('snare', 0.92, 'FUNK CRACK');
          else if (p === 7 || p === 9 || p === 15) hit('snare', 0.30, 'FUNK GHOST');

          if (p === 14) hitVoice('hihat', 'hihat_open', 0.74, 'FUNK HAT BARK');
          else hit('hihat', p % 2 === 0 ? 0.68 : 0.38, 'FUNK 16TH HAT');

          if (s === 0) hit('crash', 0.78, 'FUNK CRASH');
          if (s >= 16 && (p === 0 || p === 6 || p === 10)) hitVoice('ride', 'china', 0.66, 'FUNK COWBELL');
        },
      };

    case 'lofi':
      // 84 BPM Laid-Back Swung Lo-Fi Boom-Bap (triplet 8ths = 238 ms, 24 steps = 2 bars)
      return {
        stepMs: 238,
        length: 24,
        onStep: (s, { hit, hitVoice }) => {
          const p = s % 12; // 0=1, 2=1-swung, 3=2, 5=2-swung, 6=3, 8=3-swung, 9=4, 11=4-swung
          if (p === 0 || p === 5 || p === 8 || (s >= 12 && p === 11)) {
            hit('kick_r', p === 0 ? 0.86 : 0.70, 'LO-FI MPC KICK');
          }
          if (p === 3 || p === 9) hit('snare', 0.84, 'LO-FI RIBBON SNARE');
          else if (p === 11 && s < 12) hit('snare', 0.30, 'LO-FI GHOST');

          if (p === 0 || p === 2 || p === 3 || p === 5 || p === 6 || p === 8 || p === 9 || p === 11) {
            hit('hihat', p % 3 === 0 ? 0.62 : 0.36, 'LO-FI SWING HAT');
          }
          if (s === 0) hit('ride', 0.54, 'LO-FI WARM RIDE');
          if (s === 12) hitVoice('ride', 'china', 0.58, 'LO-FI SIZZLE');
        },
      };

    case 'metal':
    default:
      // 150 BPM Metal Double Bass + Breakdown + Tom Fill (16th notes = 100 ms, 32 steps)
      return {
        stepMs: 100,
        length: 32,
        onStep: (s, { hit }) => {
          const bar2 = s >= 16;
          if (s % 2 === 0 || (s >= 12 && s <= 15) || (s >= 26 && s <= 31)) {
            hit(s % 2 === 0 ? 'kick_r' : 'kick_l', s % 4 === 0 ? 0.94 : 0.78, 'METAL DOUBLE-BASS');
          }
          if (s === 0) hit('crash', 0.96, 'METAL ACCENT');
          else if (s === 16) hit('ride', 0.92, 'METAL BREAKDOWN');
          else if (s % 4 === 0) hit(bar2 ? 'ride' : 'hihat', 0.72, 'METAL GROOVE');
          else if (!bar2 && s % 2 === 0) hit('hihat', 0.44, 'METAL GROOVE');

          if (s === 4 || s === 12 || s === 20 || s === 28) hit('snare', 0.95, 'METAL SNARE');
          else if (s === 7 || s === 15) hit('snare', 0.25, 'METAL GHOST');

          if (s === 29) hit('tom_high', 0.85, 'METAL FILL');
          if (s === 30) hit('tom_mid', 0.88, 'METAL FILL');
          if (s === 31) hit('tom_floor', 0.94, 'METAL FILL');
        },
      };
  }
}
