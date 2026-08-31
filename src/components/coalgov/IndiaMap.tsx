import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet";
import {
  MAP_MINES,
  PRIORITY_HEX,
  priorityLevel,
  priorityRadius,
  type MapMine,
} from "@/lib/coalgov-mines";
import { useCoalGovLive } from "@/lib/coalgov-live";

type Props = {
  selectedId: string | null;
  onSelect: (mine: MapMine) => void;
};

function PanTo({ mine }: { mine: MapMine | null }) {
  const map = useMap();
  useEffect(() => {
    if (!mine) return;
    map.flyTo([mine.lat, mine.lng], Math.max(map.getZoom(), 6.5), { duration: 0.8 });
  }, [mine, map]);
  return null;
}

export default function IndiaMap({ selectedId, onSelect }: Props) {
  const { scores } = useCoalGovLive();
  const selected = MAP_MINES.find((m) => m.id === selectedId) ?? null;

  return (
    <MapContainer
      center={[22.5, 82.5]}
      zoom={5}
      minZoom={4}
      maxZoom={12}
      scrollWheelZoom
      zoomControl={false}
      className="h-full w-full coalgov-map"
      style={{ background: "#0d1014" }}
    >
      <ZoomControl position="bottomleft" />
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; OpenStreetMap contributors'
        maxZoom={19}
      />
      <PanTo mine={selected} />

      {MAP_MINES.map((mine) => {
        const score = scores[mine.id] ?? 0;
        const hex = PRIORITY_HEX[priorityLevel(score)];
        const isSelected = mine.id === selectedId;
        return (
          <CircleMarker
            key={mine.id}
            center={[mine.lat, mine.lng]}
            radius={priorityRadius(score) * (isSelected ? 1.25 : 1)}
            pathOptions={{
              color: isSelected ? "#EDEFF2" : hex,
              weight: isSelected ? 3 : 1.5,
              fillColor: hex,
              fillOpacity: isSelected ? 0.65 : 0.42,
            }}
            eventHandlers={{ click: () => onSelect(mine) }}
          >
            <Tooltip direction="top" offset={[0, -6]} opacity={1}>
              <span className="coalgov-tip">
                <strong>{mine.name}</strong>
                <br />
                priority {score} · {mine.state}
              </span>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
