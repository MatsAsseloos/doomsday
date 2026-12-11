# Doomsday Prep: grid layout and character avatars

## Why
Friends found sideways scrolling in the phase rows unclear (no visible cue that more posters sit off-screen, no arrows on phones). Profiles also feel anonymous: just a coloured letter. About 8 friends use the site.

## Goals
- Only vertical scrolling: every poster of a phase is visible without swiping sideways.
- Each person picks a Marvel character as their profile picture.

## Non-goals / anti-goals
- No photo uploads (chosen against: more work, and anyone could post anything).
- Don't make the page so long it is a chore: completed phases should get out of the way.

## Approaches considered
1. Make sideways scrolling clearer (peeking card, fade edge, visible arrows). Rejected by Mats: grid is simpler on phones.
2. **Grid per phase (chosen).**
For avatars: own photo upload (rejected), **pick from Marvel characters (chosen)**, or both (rejected).

## Design
**Grid**
- Each phase becomes a grid: about 3 posters per row on a phone, 6+ on a computer. Series keep landscape cards, 2 per row on a phone.
- The sideways arrows go away.
- Tap a phase title to fold or unfold it. Phases you've fully watched start folded when the page loads (they don't fold while you're ticking, so nothing jumps away under your finger).

**Character avatars**
- About 28 characters: the original six Avengers plus iconic ones (Spider-Man, Black Panther, Doctor Strange, Scarlet Witch, Vision, Captain Marvel, Ant-Man, Wasp, Falcon, Winter Soldier, Star-Lord, Gamora, Groot, Rocket, Loki, Thanos, Deadpool, Wolverine, Shang-Chi, Ms. Marvel, Moon Knight, Nick Fury, Doctor Doom). The list is easy to change later.
- Images: the character's picture from their Wikipedia article, hotlinked like the posters, cropped to a circle. If one fails to load, the coloured letter shows instead.
- Tap your own round avatar (top right) → menu with "Change picture" and "Switch profile". "Change picture" opens a grid of characters.
- **Builder's call:** each character can belong to one person only (first come, first served). Taken ones show who has them and can't be picked. Mats's "Manage profiles" can clear someone's picture.
- The picture shows everywhere a profile shows: top right, "Who's watching?", the crew row, and the manage panel.

**Storage**
- The Data sheet gets a 6th column `pic` with the character id. A new `avatar` action (id + PIN + character id) saves it; the server checks the id against the allowed list and that no one else has it. Admin action `clearpic`.
- This needs Code.gs pasted again and a new deployment version (same URL).

## Left to the builder
Exact character list and which Wikipedia article image fits each; exact grid sizes; the look of the character picker.
