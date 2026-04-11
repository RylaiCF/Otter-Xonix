# Nano Banana Entity Prompts

Use these prompts to generate the production PNG icons expected by the runtime.

## Output Requirements

- Save the final files as `public/sprites/otter.png`, `public/sprites/ferret.png`, and `public/sprites/chicken.png`
- Use transparent backgrounds
- Target a square `64x64` output for each icon
- Keep the character centered and readable at `24px` to `28px`

## Shared Style Lock

```text
Create a clean pixel-art character icon for a desktop arcade territory-capture game. Transparent background. Square 64x64 canvas. One full-body character, centered, occupying about 70% of the canvas. Readable at very small sizes, especially 24px to 28px. Consistent slight 3/4 side view facing right. Crisp hard pixel edges, no anti-aliasing, no blur, no painterly rendering, no soft shading, no glossy effects, no gradients. Use a small controlled palette, strong silhouette, dark outline, tiny selective highlights, and a charming retro-arcade feel. Cute and expressive, but still game-readable. No background, no text, no props, no ground shadow, no animation sheet, no multiple poses.
```

## Otter Prompt

```text
Create the player character: a small river otter icon for a retro arcade game. Warm medium-brown fur, lighter cream muzzle and belly, rounded head, compact agile body, visible thick tail, friendly but determined expression. The silhouette must read instantly as an otter even at tiny size. The character should feel heroic, nimble, and likable, with a cleaner and more polished design than a placeholder sprite. Transparent background. Keep exactly the same style, pixel density, camera angle, outline treatment, and visual weight as the shared style guide.
```

## Ferret Prompt

```text
Create an enemy character: a ferret icon for a retro arcade game. Slimmer and longer silhouette than the otter, reddish-brown fur with a lighter stripe or mask, pointed muzzle, sharper eyes, sly and slightly dangerous expression. It must read instantly as a ferret and feel more threatening than the otter without becoming scary or realistic. Transparent background. Keep exactly the same style, pixel density, camera angle, outline treatment, and visual weight as the shared style guide.
```

## Chicken Prompt

```text
Create an enemy character: a chicken icon for a retro arcade game. Rounded plump body, pale yellow or cream feathers, orange beak, small legs, alert posture, slightly goofy but readable silhouette. It should feel distinct from both the otter and the ferret, with a softer rounder shape and a more comic arcade personality. Transparent background. Keep exactly the same style, pixel density, camera angle, outline treatment, and visual weight as the shared style guide.
```

## Recommended Generation Order

1. Generate the otter first.
2. Use the otter as a reference while generating the ferret.
3. Use the otter or ferret as a reference while generating the chicken.
4. Keep the shared style lock identical for all three requests.
