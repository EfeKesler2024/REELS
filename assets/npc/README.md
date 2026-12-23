# NPC library

87 vertical NPC scenes (756×1344, 864×1152 and 1080×1920) for the cinematic reel format, sunset palette.
`npc.json` lists every file with a short description and tags (nutrition, cardio, strength, rest, progress, …)
so the bot can pick scenes that match the day's topic. Never use the same image twice in one video.
No brand names or game titles appear in the images (the small neon sign in npc26 is blurred, the wall slogan in npc29 removed;
in npc47, npc48, npc49, npc50 and npc51 the neon signs, wall lettering and the text on clothes, towels and shakers were removed).

npc34–npc46 are "posters" (`"poster": true` in npc.json): they already carry an English headline and app-style cards, so they are framed in the upper part of the frame and the video line sits below them. They are never used as the picture inside the phone.

npc47–npc56 are photorealistic (`"photo": true` in npc.json, 864×1152); all other scenes are illustrated.
npc57–npc61 are illustrated sunset scenes.
npc62–npc76 are illustrated sunset beach-gym scenes (exercises: dumbbells, squat, deadlift, dips, rings, kettlebell, battle ropes, medicine ball, box step-up, sandbag, coach).
npc77–npc87 are Christmas scenes (`"season": "christmas"`, `"from": "2026-12-23"`, `"until": "2026-12-25"`).
While a seasonal set is in its window the bot uses only that set; outside the window it is never used.
