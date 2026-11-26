import json
import os

TARGET_FILENAME = "Buildings.json"


def compact_geojson(filename):
  script_dir = os.path.dirname(os.path.abspath(__file__))

  possible_paths = [
      os.path.join(script_dir, "assets", filename),
      os.path.join(os.getcwd(), "assets", filename),
      os.path.join(script_dir, filename),
  ]

  input_path = next((p for p in possible_paths if os.path.isfile(p)), None)

  if not input_path:
    print(f"Could not find '{filename}' in 'assets' or '{script_dir}'.")
    return

  with open(input_path, "r", encoding="utf-8") as f:
    data = json.load(f)

  features = data.pop("features", [])

  # Format top-level metadata keys (type, name, crs, etc.)
  header_lines = ["{"]
  for key, value in data.items():
    header_lines.append(
        f"{json.dumps(key)}: {json.dumps(value, separators=(', ', ': '))},"
    )
  header_lines.append('"features": [')

  # Format each feature onto a single compact line
  feature_lines = []
  for i, feature in enumerate(features):
    line = json.dumps(feature, separators=(",", ":"))
    if i < len(features) - 1:
      line += ","
    feature_lines.append(line)

  footer_lines = ["]", "}"]

  # Save as Buildings_compact.json (or overwrite input_path if preferred)
  base, ext = os.path.splitext(input_path)
  output_path = f"{base}_compact{ext}"

  with open(output_path, "w", encoding="utf-8") as f:
    f.write("\n".join(header_lines + feature_lines + footer_lines) + "\n")

  print(f"Saved compact GeoJSON ({len(features)} features) -> {output_path}")


compact_geojson(TARGET_FILENAME)
