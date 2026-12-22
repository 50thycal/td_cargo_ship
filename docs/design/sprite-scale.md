# Straitwatch sprite scale (2026-12-22)

One scale for every unit in play: drawn length (world px) = 13.5 x the square root of its real length in metres, pinned to your cruiser (173 m, 177 px). A straight metres-to-px line can't fit one screen (a truck would be 10 px next to the cruiser), so the square root keeps every unit in its real order with the gaps narrowed. Units within 15% of their length on the scale kept their size.

| Unit | Real model | Real m | Was px | Target px | Now px (length x width) | Change |
| --- | --- | --- | --- | --- | --- | --- |
| Your cruiser | Ticonderoga-class cruiser | 173 | 177 | 178 | 177 x 31 | kept |
| Frigate Escort (yours) | frigate | 135 | 155 | 157 | 155 x 26 | kept |
| Launch Sub | Kilo-class submarine | 74 | 110 | 116 | 110 x 30 | kept |
| Torpedo Sub | Kilo-class submarine | 74 | 108 | 116 | 108 x 24 | kept |
| Bomber Wing (yours) | B-52 | 48.5 | 95 | 94 | 95 x 106 | kept |
| Missile Bomber | H-6 | 34.8 | 97 | 80 | 80 x 78 | x0.82 |
| Supply Run plane (yours) | C-130 | 29.8 | 89 | 74 | 74 x 86 | x0.83 |
| Stealth Bomber | B-2 | 21 | 59 | 62 | 59 x 131 | kept |
| Air Strike jet (yours) | F/A-18E | 18.3 | 91 | 58 | 58 x 42 | x0.64 |
| Gunship (yours) | AH-64 Apache | 17.7 | 95 | 57 | 57 x 50 | x0.60 |
| Attack Helicopter | Mi-24 | 17.5 | 80 | 56 | 57 x 30 | x0.71 |
| Dive Bomber | A-10 | 16.3 | 91 | 55 | 55 x 62 | x0.60 |
| Stealth Strafer | F-35 | 15.7 | 69 | 53 | 54 x 56 | x0.78 |
| Strike Jet | F-16 | 15 | 83 | 52 | 53 x 40 | x0.64 |
| Missile Truck | MZKT-7930 launcher | 12.7 | 65 | 48 | 48 x 22 | x0.74 |
| Drone Mothership | Akinci-class drone | 12.2 | 64 | 47 | 47 x 55 | x0.73 |
| Spotter Plane | MQ-9 | 11 | 51 | 45 | 45 x 72 | x0.88 |
| Supersonic missile | P-800 Oniks | 8.9 | 40 | 40 | 40 x 11 | kept |
| Heavy cruise missile | Kh-101 | 7.45 | 61 | 37 | 37 x 18 | x0.61 |
| Rocket Truck | BM-21 Grad | 7.35 | 62 | 37 | 37 x 17 | x0.60 |
| Ballistic missile | Iskander | 7.3 | 38 | 36 | 38 x 13 | kept |
| Cluster missile | Iskander, cluster warhead | 7.3 | 34 | 36 | 34 x 14 | kept |
| Torpedo | heavyweight torpedo | 7.2 | 32 | 36 | 32 x 13 | kept |
| Hydra Missile | cruise missile | 6 | 36 | 33 | 36 x 13 | kept |
| Incendiary Missile | cruise missile | 6 | 79 | 33 | 33 x 18 | x0.42 |
| Guided missile | Kh-35 | 4.4 | 34 | 28 | 28 x 11 | x0.82 |
| Attack drone | Shahed-136 | 3.5 | 36 | 25 | 25 x 23 | x0.69 |
| Sprint Drone | Shahed-136 | 3.5 | 25 | 25 | 26 x 20 | x1.04 |
| Armored Drone | Shahed-136 | 3.5 | 55 | 25 | 25 x 23 | x0.45 |
| Hydra dart | small missile | 2 | 30 | 19 | 19 x 11 | x0.63 |
| Scavenger Drone | heavy-lift quadcopter | 2 | 64 | 19 | 19 x 19 | x0.30 |
| Helicopter missile | S-8 rocket | 1.6 | 26 | 17 | 17 x 10 | x0.65 |
| Guard drone | small drone | 1.5 | 23 | 17 | 16 x 13 | x0.70 |
| Drifting mine | sea mine | 1.2 | 39 | 15 | 17 x 17 | x0.44 |
| Mini-drone | small drone | 1 | 17 | 14 | 13 x 12 | x0.76 |
| Bomblet | submunition | 1 | 18 | 14 | 14 x 14 | x0.78 |

## Kept off the scale on purpose

- **Convoy cargo ships (70 px):** on this scale a 100 m+ cargo ship would be 135 px or more. The convoy holds ships 66 px bow to bow and their hit area is 26 px, so a longer hull would overlap the next one. Growing them changes the game's rules, not just its drawing.
- **Supertanker, Repair Ship, Dreadnought:** drawn to the cargo ships' size; the Dreadnought's gun turrets are targets placed on its deck.
- **Structures:** oil rigs, the Citadel and its generators, the bridge span, the Siege Battery's pit, the Lure Beacon.
- **Pickups and blasts:** pickups are icons to tap; a blast's size is the area it hits.

Drawing only: hit areas, tap areas, the trucks' bodies on the road and the play logs are unchanged. The trucks keep the same spacing on the road, so a column now shows small gaps between trucks.
