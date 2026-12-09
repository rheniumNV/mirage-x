# @mirage-x/example-check

[日本語](README.ja.md)

An app that uses most of MirageX's features, for checking it by eye. Open it in Resonite before a release, or after changing MirageX, and check that every row behaves as described.

The panel has four pages. Each row shows, from left to right, its number and topic, the thing to look at, and what you should see.

| Page | Covers |
| --- | --- |
| 1 Display | String, color, number, enum and boolean props; nesting |
| 2 Updates | Updates on timers, mount and unmount, a growing list, a prop set back to `undefined`, Suspense, vector props (turning, moving, resizing) |
| 3 Interaction | Button, enabled/disabled, swapping the handler, an async handler, slider (number argument), text field (string argument), a handler that throws, `useBoundCallback` |
| 4 Other | The connected user and connection id, language, authentication and `clearAuth`, `useLogger` / `LogContext`, Slot references |

The pages need the templates of `Check/VStack`, `HStack`, `Label` and `Button` (the page buttons at the top); page 3 also needs `Check/Slider` and `TextField` (see [Making the templates](#making-the-templates-once)).

The blue bar above the canvas (the status bar) and the panel of check 2-7 use only the PrimitiveUix units, whose templates ship with the example. Even before the `Check/*` units have templates, a status bar clock that goes up every second shows that the server is connected and updates arrive.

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

## Making the templates (once)

The six `Check/*` units have no template (`ResFeedback.brson`) yet. A unit without one is empty and shows nothing. Make them in Resonite and pull them in with feedback, as in "Shaping Units in Resonite (feedback)" in the root README:

1. Spawn `output.brson` and build each unit's template under its `Main` slot. For each value prop, point the `Props.<name>` field in `DV/Props` at the field it should drive.
2. Save the object into a public inventory folder, put `FEEDBACK_LINK=resrec:///...` in `.env`, and run:

   ```bash
   pnpm --filter @mirage-x/example-check feedback:unit -- "Check/.+"
   pnpm --filter @mirage-x/example-check build:mirror
   ```

3. Commit the new `src/unit/Check/*/ResFeedback.brson` (and `ResFeedbackMeta.json`).

### The units

| Unit | Build | Props |
| --- | --- | --- |
| `Check/VStack` | VerticalLayout, a background Image, LayoutElement | `color` (the Image's tint, transparent by default), `spacing`, `padding`, `forceExpandWidth` (default true) / `forceExpandHeight` (default false), layout props |
| `Check/HStack` | HorizontalLayout, a background Image, LayoutElement | Same as VStack, but by default `forceExpandWidth` is false and `forceExpandHeight` true |
| `Check/Label` | Text, LayoutElement | `content`, `size`, `color`, `horizontalAlign`, `verticalAlign`, layout props |
| `Check/Button` | Button with a background Image, a Text child, LayoutElement | `label`, `color` (background), `textColor`, `enabled`, `onPress`, layout props |
| `Check/Slider` | Slider from 0 to 1, LayoutElement | `value` (initial position), `onChange`, layout props |
| `Check/TextField` | TextField, LayoutElement | `placeholder`, `onSubmit`, layout props |

- Layout props: `preferredWidth`, `preferredHeight`, `flexibleWidth`, `flexibleHeight` (LayoutElement's fields of the same names; `-1` leaves them unset) and `active` (the Active of the unit's root Slot).
- `padding` is for all four padding fields. Spread the one value to the four, with ValueCopy for example.
- `Check/Button`'s `color`: a Button normally drives its Image's tint through a ColorDriver. Point `Props.color` at the ColorDriver's normal color (NormalColor), not at the Image's Tint, or remove the ColorDriver. Point `enabled` at the Button component's Enabled (check 3-2; the server still accepts calls of a disabled button, so stopping the presses is the template's job).
- `Check/Slider`'s `value`: driving the Slider's value from `Props.value` stops the user from moving it. Write it once, as the start position. Calling `onChange` when the user lets go, or throttled, instead of on every frame of a drag, keeps the requests to the server down.

### Calling a Function prop

For a Function prop (`onPress`, `onChange`, `onSubmit`), `Props.<name>` in `DV/Props` holds the function's id (a string). To call it, use the bundled core's `Func.EmitInteractionEvent`:

1. Read the Slot for calls from the dynamic variable `AppRoot/Static.System.Func.EmitInteractionEvent` (a Slot). Keep the `AppRoot/` prefix: each unit's root has its own dynamic variable space (`DV/Props` is in it), and a bare name binds to that nearest space.
2. Send that Slot the dynamic impulse with a string value `Func.EmitInteractionEvent.SetArgs`, with the arguments as a JSON array: `[]` for `onPress`, the value for `onChange` (e.g. `[0.25]`), the text for `onSubmit` (e.g. `["abc"]`; escape `"` and `\`).
3. Then send the same Slot the dynamic impulse with a string value `Func.EmitInteractionEvent.Trigger`, with the value of `Props.<name>` (the function's id).

The core adds the connection id, the user id and the language and posts it to the server's `/events`. The arguments must be a JSON array (anything else is refused with 400 or fails with an error in the server's log), so pass `[]` with `SetArgs` even when there are no arguments.

The `PrimitiveUix/*` and `Demo/*` templates are the same as in `examples/basic`.
