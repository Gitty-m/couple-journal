import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import Supercluster from 'supercluster';
import 'leaflet/dist/leaflet.css';
import { photosApi } from '../../api/photos.api.js';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import { mapPins } from './memoryPlaces.js';

// The server fetches the tiles and keeps them (map.routes.js), so the browser never asks a map service.
const TILES_URL = '/api/map/tiles/{z}/{x}/{y}';
const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
const MAX_ZOOM = 18;
// Before there's anything to show: Israel.
const START_VIEW = { center: [31.7, 35], zoom: 7 };
// A pin is the memory's photo in a white frame, with a point below it at the place itself.
const PIN = { width: 56, height: 66 };

/** An element with text in it. Built node by node: titles are the users' own text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// Every memory on the map has photos.
function thumb(memory) {
  const img = el('img');
  img.src = photosApi.fileUrl(memory.photos[0], 'thumb');
  img.alt = '';
  return img;
}

const describe = (memory) => [formatDate(memory.date), memory.place].filter(Boolean).join(' · ');

/** A memory's pin, or a group's (`count` > 1): the newest one's photo on a little stack, with the count. */
function pinIcon(memory, count) {
  const pin = el('span', count > 1 ? 'map-pin stack' : 'map-pin');
  const frame = el('span', 'map-pin-photo');
  frame.append(thumb(memory));
  pin.append(frame);
  if (count > 1) pin.append(el('span', 'map-pin-count', count.toLocaleString('he-IL')));
  return L.divIcon({
    html: pin,
    className: 'map-marker',
    iconSize: [PIN.width, PIN.height],
    iconAnchor: [PIN.width / 2, PIN.height],
    tooltipAnchor: [0, -PIN.height],
  });
}

function tooltip(memory, count) {
  const box = el('span', 'map-tip-body');
  box.dir = 'rtl';
  if (count > 1) box.append(el('b', null, `${count} חוויות`), el('small', null, `האחרונה: ${memory.title}`));
  else box.append(el('b', null, memory.title), el('small', null, describe(memory)));
  return box;
}

/** The memories at one spot (the same place, even at the closest zoom), to pick from. */
function listOf(pins, onPick) {
  const list = el('div', 'map-list');
  list.dir = 'rtl';
  for (const { memory } of pins) {
    const item = el('button', 'map-list-item');
    item.type = 'button';
    const text = el('span');
    text.append(el('b', null, memory.title), el('small', null, describe(memory)));
    item.append(thumb(memory), text);
    item.addEventListener('click', () => onPick(memory.id));
    list.append(item);
  }
  return list;
}

/**
 * Our moments on a map: every memory whose photos carry a location is a pin with its first photo, where the photos
 * were taken. Pins close together gather into one with a count, and come apart as the map zooms in. Choosing a
 * memory opens it (`onOpen`). `memories` is null while loading.
 */
export default function PhotoMap({ memories, onOpen }) {
  const box = useRef(null);
  const view = useRef(null); // { map, layer, fitted }
  const latest = useRef({ memories, onOpen });
  const [hint, setHint] = useState(false);

  useEffect(() => {
    latest.current = { memories, onOpen };
  });

  const pins = useMemo(() => mapPins(memories), [memories]);
  // Where the pins are, and what they show. A refresh that changes neither keeps the map where the user left it.
  const places = pins.map((p) => `${p.memory.id}@${p.lat},${p.lng}`).join('|');
  const drawn = `${places}|${pins.map((p) => `${p.memory.updatedAt}:${p.memory.photos[0].id}`).join()}`;

  const showAll = (animate) => {
    const { map } = view.current;
    if (!pins.length) map.setView(START_VIEW.center, START_VIEW.zoom, { animate });
    else if (pins.length === 1) map.setView([pins[0].lat, pins[0].lng], 13, { animate });
    else {
      // Room above the places for the pins standing on them, and for the chip over the map.
      map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), {
        paddingTopLeft: [40, PIN.height + 50],
        paddingBottomRight: [40, 30],
        maxZoom: 14,
        animate,
      });
    }
  };

  // The map itself, once.
  useEffect(() => {
    const map = L.map(box.current, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 2,
      maxZoom: MAX_ZOOM,
      // Phones scroll the page with one finger and move the map with two. The wheel zooms once the map is clicked.
      dragging: !L.Browser.mobile,
      scrollWheelZoom: false,
    }).setView(START_VIEW.center, START_VIEW.zoom);
    L.control.zoom({ position: 'bottomleft', zoomInTitle: 'התקרבות', zoomOutTitle: 'התרחקות' }).addTo(map);
    L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(map);
    L.tileLayer(TILES_URL, { maxZoom: MAX_ZOOM, attribution: ATTRIBUTION, className: 'map-tiles' }).addTo(map);
    map.on('focus', () => map.scrollWheelZoom.enable());
    map.on('blur', () => map.scrollWheelZoom.disable());
    const layer = L.layerGroup().addTo(map);
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(box.current);
    view.current = { map, layer, fitted: null };
    return () => {
      resize.disconnect();
      map.remove();
      view.current = null;
    };
  }, []);

  // The pins, grouped for the current zoom and redrawn as the map moves.
  useEffect(() => {
    const { map, layer } = view.current;
    // Sizes in screen pixels (256px tiles): pins nearer than about a pin's width join.
    const index = new Supercluster({
      radius: 64,
      extent: 256,
      maxZoom: MAX_ZOOM,
      map: (props) => ({ newest: props.i }),
      reduce: (group, props) => {
        group.newest = Math.min(group.newest, props.newest);
      },
    });
    index.load(
      pins.map((pin, i) => ({
        type: 'Feature',
        properties: { i },
        geometry: { type: 'Point', coordinates: [pin.lng, pin.lat] },
      })),
    );

    const open = (memoryId) => {
      map.closePopup();
      const memory = latest.current.memories?.find((m) => m.id === memoryId);
      if (memory) latest.current.onOpen(memory);
    };

    const draw = () => {
      layer.clearLayers();
      const b = map.getBounds();
      const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      for (const { geometry, properties } of index.getClusters(bbox, Math.round(map.getZoom()))) {
        const [lng, lat] = geometry.coordinates;
        const count = properties.point_count ?? 1;
        const { memory } = pins[count > 1 ? properties.newest : properties.i];
        const marker = L.marker([lat, lng], { icon: pinIcon(memory, count), riseOnHover: true }).addTo(layer);
        const label = count > 1 ? `${count} חוויות במקום הזה` : `${memory.title}, ${describe(memory)}`;
        marker.getElement()?.setAttribute('aria-label', label);
        marker.bindTooltip(tooltip(memory, count), { direction: 'top', className: 'map-tip' });

        // A memory opens; a group zooms in until it comes apart, or lists its memories when they're at one spot.
        const choose = () => {
          if (count === 1) return open(memory.id);
          const zoom = index.getClusterExpansionZoom(properties.cluster_id);
          if (zoom <= MAX_ZOOM && map.getZoom() < MAX_ZOOM) return map.flyTo([lat, lng], zoom, { duration: 0.6 });
          const leaves = index.getLeaves(properties.cluster_id, Infinity).map((leaf) => pins[leaf.properties.i]);
          L.popup({ className: 'map-popup', closeButton: false, offset: [0, 8 - PIN.height], maxWidth: 280 })
            .setLatLng([lat, lng])
            .setContent(listOf(leaves, open))
            .openOn(map);
        };
        marker.on('click', choose);
        marker.on('keypress', (e) => e.originalEvent.key === 'Enter' && choose());
      }
    };

    // All of them in view when the places change (the first load, a memory added or moved), not on every refresh.
    if (view.current.fitted !== places) {
      showAll(false);
      view.current.fitted = places;
    }
    draw();
    map.on('moveend', draw);
    return () => {
      map.off('moveend', draw);
      layer.clearLayers();
    };
    // `drawn` covers everything the pins show; the rest is read when it's used.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn]);

  // Phones: a finger that tries to move the map gets a word on how to.
  useEffect(() => {
    if (!L.Browser.mobile) return undefined;
    const node = box.current;
    let timer;
    const onTouchMove = (e) => {
      if (e.touches.length !== 1) return;
      setHint(true);
      clearTimeout(timer);
      timer = setTimeout(() => setHint(false), 1400);
    };
    node.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      node.removeEventListener('touchmove', onTouchMove);
      clearTimeout(timer);
    };
  }, []);

  return (
    <section className="photo-map" aria-label="מפת החוויות">
      <div ref={box} className="photo-map-canvas" dir="ltr" />
      {pins.length > 0 && (
        <button type="button" className="map-chip" onClick={() => showAll(true)} title="להציג את כולן">
          <Icon name="map-pin" size={15} />
          {pins.length === 1 ? 'חוויה אחת על המפה' : `${pins.length} חוויות על המפה`}
        </button>
      )}
      {memories && !pins.length && (
        <div className="photo-map-empty">
          <div className="card">
            <span className="empty-icon">
              <Icon name="map-pin" size={26} />
            </span>
            <p>חוויות עם תמונות מטיולים ויציאות יופיעו כאן, במקום שבו צולמו.</p>
            <Link to="/memories/import" className="btn small">
              ייבוא תמונות
            </Link>
          </div>
        </div>
      )}
      <p className={hint ? 'map-hint on' : 'map-hint'} aria-hidden="true">
        כדי להזיז את המפה, השתמשו בשתי אצבעות
      </p>
    </section>
  );
}
