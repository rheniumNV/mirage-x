# @mirage-x/example-check

[日本語](README.ja.md)

An app that uses most of MirageX's features, for checking it by eye. Open it in Resonite before a release, or after changing MirageX, and check that every row behaves as described.

The panel has four pages. Each row shows, from left to right, its number and topic, the thing to look at, and what you should see.

| Page | Covers |
| --- | --- |
| 1 Display | String, color, number, enum and boolean props; nesting |
| 2 Updates | Updates on timers, mount and unmount, a growing list, a prop set back to `undefined`, Suspense, vector props (turning, moving, resizing) |
| 3 Interaction | Button, enabled/disabled, swapping the handler, an async handler, a number argument, a string argument, a handler that throws, `useBoundCallback` |
| 4 Other | The connected user and connection id, language, authentication and `clearAuth`, `useLogger` / `LogContext`, Slot references |

The blue bar above the canvas (the status bar) and the panel of check 2-7 use only the PrimitiveUix units. If the status bar's clock goes up every second, the server is connected and updates arrive.

## Run it

From the repo root:

```bash
pnpm install
pnpm build
pnpm --filter @mirage-x/example-check build:mirror
pnpm --filter @mirage-x/example-check start
```

The server listens on `http://localhost:3200/` (`examples/basic` uses 3100, so both can run at once). Drag `examples/check/output/output.brson` into a Resonite world.

To check 4-3 (authentication) too, put `DEFAULT_AUTH_TOKEN=` and any text in `examples/check/.env` before starting (see `.env.example`).

## Checking

1. Check that the status bar's clock goes up (connection and updates).
2. Switch through the pages "1 Display" to "4 Other" with the buttons at the top, and compare each row with the note on its right. Switching pages also mounts and unmounts a large subtree.
3. After pressing 3-7, check that the server logs a line like this, and that the other buttons still work:

   ```text
   [ERROR] … [example-check] interactionEvent error Error: check: intended error
   ```

4. After pressing 4-4, check that the server logs a line like this (ending with the count and the connection id):

   ```text
   [INFO] … [example-check > connection > render > check-4-4] check: button pressed 1 connectionId: …
   ```

5. Several connections: spawn the object a second time (or have another user open it). Each keeps its own page and counts, and their connection ids in 4-1 differ.
6. Version updates: with the server running, run `build:mirror` again. When the output changed, the open objects get the new version and reconnect.

Write down the number of any row that does not behave as described.

The order of sibling units (reordering with keys, inserting in the middle) is not synced by MirageX yet, so it is not checked (#89).

## Templates

The templates (`ResFeedback.brson`) of the six `Check/*` units are not made in Resonite: a script makes them. It copies components from the simple frame bundled with `@mirage-x/mirror` (its button, layouts and the ProtoFlux a button press runs) and from the PrimitiveUix feedback, and wires them to the units' props. To make them again (every run gives the same files):

```bash
pnpm --filter @mirage-x/example-check generate:templates
pnpm --filter @mirage-x/example-check build:mirror
```

To touch up their look in Resonite, pull them in as in "Shaping Units in Resonite (feedback)" in the root README (`feedback:unit -- "Check/.+"`). What you pull in replaces the generated files.

| Unit | Contents | Props |
| --- | --- | --- |
| `Check/VStack` | VerticalLayout, a background Image, LayoutElement | `color` (the Image's tint, transparent by default), `spacing`, `padding` (all four sides), `forceExpandWidth` (default true) / `forceExpandHeight` (default false), layout props |
| `Check/HStack` | HorizontalLayout, a background Image, LayoutElement | Same as VStack, but by default `forceExpandWidth` is false and `forceExpandHeight` true |
| `Check/Label` | Text, LayoutElement | `content`, `size`, `color`, `horizontalAlign`, `verticalAlign`, layout props |
| `Check/Button` | Button (a background Image and a Text) | `label`, `color` (the Button's BaseColor), `textColor`, `enabled` (the Button's Enabled), `onPress` (no arguments), layout props |
| `Check/NumberChoice` | A row of buttons 0, 0.25, 0.5, 0.75 and 1 | `onSelect` (the pressed button's number), layout props |
| `Check/TextChoice` | A row of buttons "Hello", "テスト" and `a "quote"` | `onSelect` (the pressed button's text), layout props |

- Layout props: `preferredWidth`, `preferredHeight`, `flexibleWidth`, `flexibleHeight` (LayoutElement's fields of the same names; `-1` leaves them unset) and `active` (the Active of the unit's main slot, which is named after the unit: `VStack`, `Button` and so on).
- `padding` reaches all four sides through four dynamic variables (DynamicField) of the same name.
- In UIX, only the backmost Image of a canvas needs a material; the others can do without (when each has its own, overlapping Images Z-fight). Texts do need theirs. So the generated templates' Images have no material and their Texts keep one, and the main panel in `src/app.tsx` puts a `PrimitiveImage`, which has one, at the back.
- Resonite's slider and text field are not used: there is no component to copy them from. Rows of buttons that send fixed values check the number and string arguments instead.

### Calling a Function prop

For a Function prop (`onPress`, `onSelect`), `Props.<name>` in `DV/Props` holds the function's id (a string). When a button is pressed, the generated templates call it like this (from ProtoFlux's ButtonEvents):

1. Read the Slot for calls from the dynamic variable `AppRoot/Static.System.Func.EmitInteractionEvent` (a Slot). Keep the `AppRoot/` prefix: each unit's root has its own dynamic variable space (`DV/Props` is in it), and a bare name binds to that nearest space.
2. Send that Slot the dynamic impulse with a string value `Func.EmitInteractionEvent.SetArgs`, with the arguments as a JSON array (`[]`, `[0.25]`, `["テスト"]` and so on).
3. Then send the same Slot the dynamic impulse with a string value `Func.EmitInteractionEvent.Trigger`, with the value of `Props.<name>` (the function's id).

The core adds the connection id, the user id and the language and posts it to the server's `/events`. The arguments must be a JSON array (anything else is refused with 400 or fails with an error in the server's log).

The `PrimitiveUix/*` and `Demo/*` templates are the same as in `examples/basic`.
