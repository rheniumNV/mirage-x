# @mirage-x/example-check

[日本語](README.ja.md)

An app that uses most of MirageX's features, for checking it by eye. Open it in Resonite before a release, or after changing MirageX, and check that every row behaves as described.

The panel has four pages. Each row shows, from left to right, its number and topic, the thing to look at, and what you should see.

| Page | Covers | Templates needed |
| --- | --- | --- |
| 1 Display | String, color, number, enum and boolean props; nesting | Check/VStack, HStack, Label |
| 2 Updates | Updates on timers, mount and unmount, reordering with keys, a growing list, a prop set back to `undefined`, Suspense | Same |
| 3 Interaction | Button, enabled/disabled, swapping the handler, an async handler, slider (number argument), text field (string argument), a handler that throws, `useBoundCallback` | Also Check/Button, Slider, TextField |
| 4 Other | The connected user, language, authentication state, `useLogger` / `LogContext`, Slot references | Check/Button |

The blue bar above the canvas (the status bar) uses only the PrimitiveUix units, whose templates ship with the example. It shows that the connection and updates work even before the `Check/*` units have templates: if its clock goes up every second, the server is connected.

## Run it

From the repo root:

```bash
pnpm install
pnpm build
pnpm --filter @mirage-x/example-check build:mirror
pnpm --filter @mirage-x/example-check start
```

The server listens on `http://localhost:3200/` (`examples/basic` uses 3100, so both can run at once). Drag `examples/check/output/output.brson` into a Resonite world.

## Checking

1. Check that the status bar's clock goes up (connection and updates).
2. Switch through the pages "1 Display" to "4 Other" with the buttons at the top, and compare each row with the note on its right. Switching pages also mounts and unmounts a large subtree.
3. After pressing 3-7 on "3 Interaction", check that the server logs `[ERROR] … interactionEvent error Error: check: intended error` and that the other buttons still work.
4. After pressing 4-4 on "4 Other", check that the server logs `[check-4-4] check: button pressed <count>`.

Write down the number of any row that does not behave as described.

## Making the templates (once)

The six `Check/*` units have no template (`ResFeedback.brson`) yet. A unit without one is empty and shows nothing. Make them in Resonite and pull them in with feedback, as in "Shaping Units in Resonite (feedback)" in the root README:

1. Spawn `output.brson` and build each unit's template under its `Main` slot. For each value prop, point the `Props.<name>` field in `DV/Props` at the field it should drive.
2. Save the object into a public inventory folder, put `FEEDBACK_LINK=resrec:///...` in `.env`, and run:

   ```bash
   pnpm --filter @mirage-x/example-check feedback:unit -- "Check/.+"
   pnpm --filter @mirage-x/example-check build:mirror
   ```

3. Commit the new `src/unit/Check/*/ResFeedback.brson` (and `ResFeedbackMeta.json`).

The units' props, and roughly what they drive:

| Unit | Build | Props |
| --- | --- | --- |
| `Check/VStack` | VerticalLayout, a background Image, LayoutElement | `color` (the Image's tint, transparent by default), `spacing`, `padding` (all four sides), `forceExpandWidth` / `forceExpandHeight`, layout props |
| `Check/HStack` | HorizontalLayout, a background Image, LayoutElement | Same as VStack |
| `Check/Label` | Text, LayoutElement | `content`, `size`, `color`, `horizontalAlign`, `verticalAlign`, layout props |
| `Check/Button` | Button with a background Image, a Text child, LayoutElement | `label`, `color` (background), `textColor`, `enabled` (whether the Button can be pressed), `onPress`, layout props |
| `Check/Slider` | Slider from 0 to 1, LayoutElement | `value` (initial position), `onChange`, layout props |
| `Check/TextField` | TextField, LayoutElement | `placeholder`, `onSubmit`, layout props |

- Layout props: `preferredWidth`, `preferredHeight`, `flexibleWidth`, `flexibleHeight` (LayoutElement's fields of the same names; `-1` leaves them unset) and `active` (the Active of the unit's root Slot).
- For a Function prop (`onPress`, `onChange`, `onSubmit`), `Props.<name>` in `DV/Props` holds the function's id (a string). When the user presses, moves or confirms, call that id through MirageX's function call. The arguments: none for `onPress`, the value (a number) for `onChange`, the text (a string) for `onSubmit`.
- While `enabled` is false, the Button must not be pressable (check 3-2).

The `PrimitiveUix/*` and `Demo/*` templates are the same as in `examples/basic`.
