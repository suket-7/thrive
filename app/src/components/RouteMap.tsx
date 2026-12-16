import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Image, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { T } from "@/components/ui";
import type { Point } from "@/lib/tracking";
import { colors, radius } from "@/lib/theme";

const TILE = 256;
/**
 * Streets come from MapTiler, whose free plan needs a key (maptiler.com, no card): set EXPO_PUBLIC_MAPTILER_KEY.
 * Without one the route is drawn on a plain grid. (OpenStreetMap's own servers don't allow apps like this.)
 */
const MAP_KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY;

/** Latitude and longitude to pixels on the world map at zoom `z`. */
function project(lat: number, lng: number, z: number) {
  const size = TILE * 2 ** z;
  const sin = Math.min(0.9999, Math.max(-0.9999, Math.sin((lat * Math.PI) / 180)));
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

/** A street map with the route drawn on it: green where it started, red where it ended (or where you are). */
export function RouteMap({ points, height = 260, live }: { points: Point[]; height?: number; live?: boolean }) {
  const [width, setWidth] = useState(0);
  const lats = points.map((p) => p[0]), lngs = points.map((p) => p[1]);
  const mid = points.length ? { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 } : null;

  // The closest zoom at which the whole route still fits, with a margin.
  let zoom = 16;
  if (mid && width) {
    while (zoom > 3) {
      const a = project(Math.max(...lats), Math.min(...lngs), zoom);
      const b = project(Math.min(...lats), Math.max(...lngs), zoom);
      if (b.x - a.x < width - 56 && b.y - a.y < height - 56) break;
      zoom -= 1;
    }
  }

  let content = null;
  if (mid && width) {
    const centre = project(mid.lat, mid.lng, zoom);
    const left = centre.x - width / 2, top = centre.y - height / 2;
    const tiles = [];
    for (let x = Math.floor(left / TILE); MAP_KEY && x <= Math.floor((left + width) / TILE); x++) {
      for (let y = Math.floor(top / TILE); y <= Math.floor((top + height) / TILE); y++) {
        if (y < 0 || y >= 2 ** zoom) continue;
        const wrapped = ((x % 2 ** zoom) + 2 ** zoom) % 2 ** zoom;
        tiles.push(
          <Image key={`${zoom}/${x}/${y}`} source={{ uri: `https://api.maptiler.com/maps/streets-v2/256/${zoom}/${wrapped}/${y}.png?key=${MAP_KEY}` }}
            style={{ position: "absolute", left: x * TILE - left, top: y * TILE - top, width: TILE, height: TILE }} />,
        );
      }
    }
    const xy = points.map((p) => { const q = project(p[0], p[1], zoom); return [q.x - left, q.y - top]; });
    const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
    const start = xy[0], end = xy[xy.length - 1];
    content = (
      <>
        {tiles}
        <Svg width={width} height={height} style={{ position: "absolute" }}>
          {!MAP_KEY ? <Path d={Array.from({ length: 12 }, (_, i) => `M0 ${i * 40}H${width}M${i * 40} 0V${height}`).join("")} stroke="rgba(255,255,255,0.07)" strokeWidth={1} /> : null}
          <Path d={line} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={line} stroke="#FC4C02" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Circle cx={start[0]} cy={start[1]} r={7} fill="#22A45D" stroke="#FFFFFF" strokeWidth={3} />
          <Circle cx={end[0]} cy={end[1]} r={live ? 9 : 7} fill={live ? "#2F7BFF" : "#E5383B"} stroke="#FFFFFF" strokeWidth={3} />
        </Svg>
        <View style={{ position: "absolute", right: 6, bottom: 4, paddingHorizontal: 6, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.85)" }}>
          <T variant="small" color="#333333" style={{ fontSize: 10, lineHeight: 14 }}>{MAP_KEY ? "© MapTiler © OpenStreetMap contributors" : "Add a map key to see streets"}</T>
        </View>
      </>
    );
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height, borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.cardAlt }}
      accessible accessibilityRole="image" accessibilityLabel={points.length ? "Map of your route" : "Waiting for your location"}>
      {content ?? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Ionicons name="locate" size={34} color={colors.muted} />
          <T variant="small">{live ? "Finding you… go outdoors for the best signal" : "No route recorded"}</T>
        </View>
      )}
    </View>
  );
}
