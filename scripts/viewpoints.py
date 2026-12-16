"""Landmark camera targets and minimum visible spans (metres in the camera plane)."""


def frame_landmarks(views, labels):
    def frame(key, target, offset, width, height):
        if key in views:
            views[key].update(target=target, pos=[x + d for x, d in zip(target, offset)],
                              span=[width, height])

    by_name = {label["name"]: label for label in labels}
    for key, name, offset, width, height in [
        ("pkin", "Pałac Kultury i Nauki", (420, 160, 300), 151, 313),
        ("zlota44", "Złota 44", (260, 140, 240), 109, 238),
    ]:
        if name in by_name:
            l = by_name[name]
            frame(key, [l["x"] + .5, (l["g"] + l["z"]) / 2 + 5, l["y"] + .5], offset, width, height)
    frame("station", [446, 53, 2747], (235, 76, 145), 210, 115)
    # Include the central pylon and cable fan as well as the Kopernik waterfront.
    frame("vistula", [2850, 29, 2105], (-280, 225, 608), 570, 245)
    # The tangent to the far roof edge placed the label above the railway.
    if "PGE Narodowy" in by_name:
        by_name["PGE Narodowy"].update(x=3579, y=2621, z=78, g=18)
    frame("stadium", [3579.5, 58, 2621.5], (-407, 167, 352), 416, 222)
