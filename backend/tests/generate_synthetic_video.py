from __future__ import annotations

import av
from PIL import Image, ImageDraw


def generate_synthetic_shooting_mp4(output_path: str, fps: int = 30) -> None:
    """
    Generates a 640x360 MP4 video with 2 distinct basketball shots:
      - Shot 1 (frames 10..42): Clean swish into hoop center (480, 120)
      - Shot 2 (frames 75..107): Airball falling short at (405, 190)
    """
    width, height = 640, 360
    container = av.open(output_path, mode="w")
    stream = container.add_stream("mpeg4", rate=fps)
    stream.width = width
    stream.height = height
    stream.pix_fmt = "yuv420p"
    stream.bit_rate = 2_000_000

    total_frames = 120

    def draw_ball_pos(frame_idx: int) -> tuple[float, float] | None:
        # Shot 1: frames 10..42 (swish through 480, 120)
        if 10 <= frame_idx <= 42:
            t = (frame_idx - 10) / 32.0
            # Start (160, 250) -> Apex ~(350, 40) -> Hoop (480, 120) at t=0.80 -> Below (480, 185) at t=1.0
            if t <= 0.80:
                u = t / 0.80
                bx = 160 + u * (480 - 160)
                by = (1 - u) * 250 + u * 120 - 4 * u * (1 - u) * 145
            else:
                u = (t - 0.80) / 0.20
                bx = 480
                by = 120 + u * 65
            return (bx, by)

        # Shot 2: frames 75..107 (airball short at x=405)
        if 75 <= frame_idx <= 107:
            t = (frame_idx - 75) / 32.0
            bx = 140 + t * (405 - 140)
            by = (1 - t) * 255 + t * 195 - 4 * t * (1 - t) * 130
            return (bx, by)

        return None

    for idx in range(total_frames):
        img = Image.new("RGB", (width, height), (34, 42, 56))
        draw = ImageDraw.Draw(img)

        # Draw court key lines
        draw.polygon([(120, 290), (490, 290), (540, 340), (90, 340)], outline=(200, 200, 200), width=2)
        # Draw backboard and hoop at (480, 120)
        draw.rectangle([498, 70, 506, 130], fill=(220, 220, 230))
        draw.ellipse([462, 114, 498, 126], outline=(200, 50, 50), width=3)

        pos = draw_ball_pos(idx)
        if pos is not None:
            bx, by = pos
            r = 12
            draw.ellipse([bx - r, by - r, bx + r, by + r], fill=(245, 110, 20), outline=(180, 70, 10))

        video_frame = av.VideoFrame.from_image(img)
        for packet in stream.encode(video_frame):
            container.mux(packet)

    for packet in stream.encode():
        container.mux(packet)
    container.close()


if __name__ == "__main__":
    generate_synthetic_shooting_mp4("synthetic_test.mp4")
