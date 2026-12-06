import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  DIARY_APPEARANCE_PRESETS,
  ENVIRONMENT_PRESETS,
  INK_SWATCHES,
  LEATHER_SWATCHES,
  PAGE_SWATCHES,
  PERSONALITY_PRESETS,
} from '../constants/presets';
import { useDiary } from '../contexts/DiaryContext';
import {
  CoverCondition,
  DecorativeDetails,
  EnvironmentPresetId,
  HandwritingFont,
  LeatherTextureType,
  PageMarginPreset,
  PageSizePreset,
  PaperTextureType,
  QuillStyle,
  SpineDesign,
  TomPersonalityPreset,
} from '../types/diary';

type TabId = 'diary' | 'environment' | 'typography' | 'personality' | 'sound';

const HANDWRITING_FONTS: HandwritingFont[] = [
  'Marck Script',
  'La Belle Aurore',
  'Alex Brush',
  'Caveat',
  'Reenie Beanie',
  'IM Fell English',
  'Libre Baskerville',
  'Cormorant Garamond',
];

function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.05,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-[11px] text-[#c7b99e]">
        <span>{label}</span>
        <span className="tabular-nums text-[#8f826b]">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#c4a872]"
      />
    </label>
  );
}

export function CustomisationDrawer() {
  const { activeDrawer, setActiveDrawer, settings, updateSettings, resetSettings } = useDiary();
  const [tab, setTab] = useState<TabId>('diary');

  if (activeDrawer !== 'customize') return null;

  return (
    <aside
      aria-label="Diary Customisation Studio"
      className="pointer-events-auto fixed top-12 right-0 bottom-0 z-30 flex w-full max-w-md flex-col border-l border-[#c4a872]/20 bg-[#100e0c]/96 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#c4a872]/15 px-5 py-4">
        <h2 className="font-display text-xl font-semibold text-[#efe5d0]">
          Artefact Customisation
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetSettings}
            title="Reset all settings to defaults"
            className="flex items-center gap-1 border border-[#c4a872]/20 px-2.5 py-1 text-[11px] text-[#b5a58a] hover:text-[#f5ebd6]"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer(null)}
            aria-label="Close customisation"
            className="p-1.5 text-[#a8997e] hover:text-[#f5ebd6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex border-b border-[#c4a872]/15 bg-[#15120e] px-3">
        {(
          [
            ['diary', 'Diary'],
            ['environment', 'Room'],
            ['typography', 'Ink'],
            ['personality', 'Tom'],
            ['sound', 'Sound'],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === id
                ? 'border-b-2 border-[#c4a872] text-[#f5ebd6]'
                : 'text-[#8e8068] hover:text-[#dfd2b8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="diary-scroll flex-1 space-y-5 overflow-y-auto p-5 text-xs text-[#dfd2b8]">
        {tab === 'diary' && (
          <>
            <div>
              <p className="mb-2 text-[11px] text-[#a5967e]">Edition Presets</p>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(DIARY_APPEARANCE_PRESETS).map(([name, preset]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        diaryAppearance: structuredClone(preset),
                      }))
                    }
                    className={`border px-3 py-2 text-left text-[11px] transition-colors ${
                      settings.diaryAppearance.presetName === name
                        ? 'border-[#c4a872] bg-[#261f15] text-[#f5ebd6]'
                        : 'border-[#c4a872]/20 bg-[#16130f] text-[#b8a98e] hover:border-[#c4a872]/45'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] text-[#a5967e]">Leather Binding Colour</p>
              <div className="flex flex-wrap items-center gap-2">
                {LEATHER_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.name}
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        diaryAppearance: {
                          ...prev.diaryAppearance,
                          presetName: 'Custom',
                          leatherColor: s.hex,
                        },
                      }))
                    }
                    className={`h-7 w-7 border ${
                      settings.diaryAppearance.leatherColor === s.hex
                        ? 'border-[#e6c98e] ring-1 ring-[#e6c98e]'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom leather colour"
                  value={settings.diaryAppearance.leatherColor}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        presetName: 'Custom',
                        leatherColor: e.target.value,
                      },
                    }))
                  }
                  className="h-7 w-9 cursor-pointer border border-[#c4a872]/30 bg-transparent"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Leather Grain</span>
                <select
                  value={settings.diaryAppearance.leatherTexture}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        leatherTexture: e.target.value as LeatherTextureType,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2.5 py-2 text-xs text-[#efe5d0]"
                >
                  <option value="pebbled">Pebbled Morocco</option>
                  <option value="calfskin">Smooth Calfskin</option>
                  <option value="cracked">Cracked Antique</option>
                  <option value="aged-grain">Aged Grain</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Cover Condition</span>
                <select
                  value={settings.diaryAppearance.coverCondition}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        coverCondition: e.target.value as CoverCondition,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2.5 py-2 text-xs text-[#efe5d0]"
                >
                  <option value="pristine">Preserved</option>
                  <option value="worn">Worn</option>
                  <option value="weathered">Weathered</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Spine Design</span>
                <select
                  value={settings.diaryAppearance.spineDesign}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        spineDesign: e.target.value as SpineDesign,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2.5 py-2 text-xs text-[#efe5d0]"
                >
                  <option value="ribbed-classic">Five Raised Ribs</option>
                  <option value="gilded-bands">Gilded Bands</option>
                  <option value="smooth-archival">Smooth Archival</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Corner Fittings</span>
                <select
                  value={settings.diaryAppearance.decorativeDetails}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        decorativeDetails: e.target.value as DecorativeDetails,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2.5 py-2 text-xs text-[#efe5d0]"
                >
                  <option value="brass-corners">Brass Corners</option>
                  <option value="silver-clasps">Silver Trim</option>
                  <option value="blind-tooled">Blind-Tooled</option>
                  <option value="minimal">Plain Leather</option>
                </select>
              </label>
            </div>

            <div>
              <p className="mb-2 text-[11px] text-[#a5967e]">Parchment Tone</p>
              <div className="flex flex-wrap gap-2">
                {PAGE_SWATCHES.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    title={p.name}
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        diaryAppearance: { ...prev.diaryAppearance, pageColor: p.hex },
                      }))
                    }
                    className={`h-7 w-7 border ${
                      settings.diaryAppearance.pageColor === p.hex
                        ? 'border-[#e6c98e] ring-1 ring-[#e6c98e]'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Paper</span>
                <select
                  value={settings.diaryAppearance.paperTexture}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        paperTexture: e.target.value as PaperTextureType,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2 py-1.5 text-[11px] text-[#efe5d0]"
                >
                  <option value="laid-parchment">Laid</option>
                  <option value="vellum">Vellum</option>
                  <option value="deckled-antique">Deckled</option>
                  <option value="linen">Linen</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Margins</span>
                <select
                  value={settings.diaryAppearance.pageMargins}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        pageMargins: e.target.value as PageMarginPreset,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2 py-1.5 text-[11px] text-[#efe5d0]"
                >
                  <option value="compact">Compact</option>
                  <option value="balanced">Balanced</option>
                  <option value="generous">Generous</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#a5967e]">Volume Size</span>
                <select
                  value={settings.diaryAppearance.pageSize}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      diaryAppearance: {
                        ...prev.diaryAppearance,
                        pageSize: e.target.value as PageSizePreset,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2 py-1.5 text-[11px] text-[#efe5d0]"
                >
                  <option value="pocket">Pocket</option>
                  <option value="standard">Standard</option>
                  <option value="folio">Folio</option>
                </select>
              </label>
            </div>

            <SliderRow
              label="Diary Thickness"
              value={settings.diaryAppearance.diaryThickness}
              min={0.6}
              max={1.5}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  diaryAppearance: { ...prev.diaryAppearance, diaryThickness: v },
                }))
              }
            />
            <SliderRow
              label="Corner Wear"
              value={settings.diaryAppearance.cornerWear}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  diaryAppearance: { ...prev.diaryAppearance, cornerWear: v },
                }))
              }
            />
          </>
        )}

        {tab === 'environment' && (
          <>
            <div className="space-y-2">
              <p className="text-[11px] text-[#a5967e]">Atmosphere &amp; Chamber</p>
              <div className="space-y-1.5">
                {Object.values(ENVIRONMENT_PRESETS).map((env) => (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        environment: {
                          ...prev.environment,
                          preset: env.id as EnvironmentPresetId,
                        },
                      }))
                    }
                    className={`w-full border px-3 py-2 text-left transition-colors ${
                      settings.environment.preset === env.id
                        ? 'border-[#c4a872] bg-[#261f15]'
                        : 'border-[#c4a872]/18 bg-[#16130f] hover:border-[#c4a872]/45'
                    }`}
                  >
                    <p className="text-xs font-medium text-[#efe5d0]">{env.name}</p>
                    <p className="text-[11px] text-[#9b8d74]">{env.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>

            <SliderRow
              label="Ambient Brightness"
              value={settings.environment.ambientBrightness}
              min={0}
              max={1.4}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, ambientBrightness: v },
                }))
              }
            />
            <SliderRow
              label="Candle Brightness"
              value={settings.environment.candleBrightness}
              min={0}
              max={2}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, candleBrightness: v },
                }))
              }
            />
            <SliderRow
              label="Light Temperature (Cool ↔ Warm)"
              value={settings.environment.lightTemperature}
              min={-1}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, lightTemperature: v },
                }))
              }
            />
            <SliderRow
              label="Background Darkness"
              value={settings.environment.backgroundDarkness}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, backgroundDarkness: v },
                }))
              }
            />
            <SliderRow
              label="Shadow Intensity"
              value={settings.environment.shadowIntensity}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, shadowIntensity: v },
                }))
              }
            />
            <SliderRow
              label="Dust & Particle Density"
              value={settings.environment.particleDensity}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, particleDensity: v },
                }))
              }
            />
            <SliderRow
              label="Atmospheric Fog"
              value={settings.environment.atmosphericFog}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, atmosphericFog: v },
                }))
              }
            />
            <SliderRow
              label="Depth of Field Vignette"
              value={settings.environment.depthOfField}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, depthOfField: v },
                }))
              }
            />
            <SliderRow
              label="Animation Speed"
              value={settings.environment.animationSpeed}
              min={0.5}
              max={2}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, animationSpeed: v },
                }))
              }
            />

            <div className="space-y-2 border-t border-[#c4a872]/15 pt-3">
              <label className="flex items-center justify-between">
                <span>Reduced Motion</span>
                <input
                  type="checkbox"
                  checked={settings.environment.reducedMotion}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      environment: { ...prev.environment, reducedMotion: e.target.checked },
                    }))
                  }
                  className="accent-[#c4a872]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>2D Parchment Mode</span>
                <input
                  type="checkbox"
                  checked={settings.environment.fallback2D}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      environment: { ...prev.environment, fallback2D: e.target.checked },
                    }))
                  }
                  className="accent-[#c4a872]"
                />
              </label>
            </div>
          </>
        )}

        {tab === 'typography' && (
          <>
            <div className="space-y-3 border border-[#c4a872]/15 bg-[#16130f] p-3.5">
              <p className="font-medium text-[#eadbc0]">Your Fountain Pen</p>
              <div className="flex flex-wrap gap-2">
                {INK_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.name}
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        writingPen: { ...prev.writingPen, inkColor: s.hex },
                      }))
                    }
                    className={`h-6 w-6 border ${
                      settings.writingPen.inkColor === s.hex
                        ? 'border-[#e6c98e] ring-1 ring-[#e6c98e]'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                ))}
              </div>
              <SliderRow
                label="Nib Stroke Width"
                value={settings.writingPen.strokeWidth}
                min={2.5}
                max={12.0}
                step={0.2}
                onChange={(v) =>
                  updateSettings((prev) => ({
                    ...prev,
                    writingPen: { ...prev.writingPen, strokeWidth: v },
                  }))
                }
              />
              <SliderRow
                label="Ink Opacity"
                value={settings.writingPen.inkOpacity}
                min={0.45}
                max={1.0}
                step={0.05}
                onChange={(v) =>
                  updateSettings((prev) => ({
                    ...prev,
                    writingPen: { ...prev.writingPen, inkOpacity: v },
                  }))
                }
              />
              <label className="flex items-center justify-between pt-1">
                <span>Subtle Parchment Ruled Lines</span>
                <input
                  type="checkbox"
                  checked={settings.writingPen.ruledLines}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      writingPen: { ...prev.writingPen, ruledLines: e.target.checked },
                    }))
                  }
                  className="accent-[#c4a872]"
                />
              </label>
              <label className="block space-y-1 pt-1">
                <span className="text-[11px] text-[#a5967e]">Rewritten Cursive Script</span>
                <select
                  value={settings.typography.userFont}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      typography: {
                        ...prev.typography,
                        userFont: e.target.value as HandwritingFont,
                      },
                    }))
                  }
                  className="w-full border border-[#c4a872]/25 bg-[#0f0d0b] px-2.5 py-2 text-xs text-[#efe5d0]"
                >
                  {HANDWRITING_FONTS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <SliderRow
                label="Handwriting Size (px)"
                value={settings.typography.userFontSize}
                min={18}
                max={38}
                step={1}
                onChange={(v) =>
                  updateSettings((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, userFontSize: v },
                  }))
                }
              />
            </div>

            <div className="space-y-3 border border-[#c4a872]/15 bg-[#16130f] p-3.5">
              <p className="font-medium text-[#eadbc0]">Tom Riddle&apos;s Ink</p>
              <select
                value={settings.typography.tomFont}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      tomFont: e.target.value as HandwritingFont,
                    },
                  }))
                }
                className="w-full border border-[#c4a872]/25 bg-[#0f0d0b] px-2.5 py-2 text-xs text-[#efe5d0]"
              >
                {HANDWRITING_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap gap-2">
                {INK_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.name}
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, tomInkColor: s.hex },
                      }))
                    }
                    className={`h-6 w-6 border ${
                      settings.typography.tomInkColor === s.hex
                        ? 'border-[#e6c98e] ring-1 ring-[#e6c98e]'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                ))}
              </div>
              <SliderRow
                label="Font Size (px)"
                value={settings.typography.tomFontSize}
                min={18}
                max={38}
                step={1}
                onChange={(v) =>
                  updateSettings((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, tomFontSize: v },
                  }))
                }
              />
              <SliderRow
                label="Line Spacing"
                value={settings.typography.tomLineSpacing}
                min={1.25}
                max={2.0}
                onChange={(v) =>
                  updateSettings((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, tomLineSpacing: v },
                  }))
                }
              />
            </div>

            <SliderRow
              label="Magical Writing Speed"
              value={settings.typography.writingSpeed}
              min={0.4}
              max={3.0}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  typography: { ...prev.typography, writingSpeed: v },
                }))
              }
            />
            <SliderRow
              label="Ink Absorption & Bleed"
              value={settings.typography.inkSpread}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  typography: { ...prev.typography, inkSpread: v },
                }))
              }
            />

            <div className="space-y-2 border-t border-[#c4a872]/15 pt-3">
              <label className="flex items-center justify-between">
                <span>Magical Ink Shimmer</span>
                <input
                  type="checkbox"
                  checked={settings.typography.magicalEffects}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, magicalEffects: e.target.checked },
                    }))
                  }
                  className="accent-[#c4a872]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Animated 3D Feather Quill</span>
                <input
                  type="checkbox"
                  checked={settings.typography.quillEnabled}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, quillEnabled: e.target.checked },
                    }))
                  }
                  className="accent-[#c4a872]"
                />
              </label>
              {settings.typography.quillEnabled && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#a5967e]">Quill Plume</span>
                  <select
                    value={settings.typography.quillStyle}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        typography: {
                          ...prev.typography,
                          quillStyle: e.target.value as QuillStyle,
                        },
                      }))
                    }
                    className="w-full border border-[#c4a872]/25 bg-[#16130f] px-2.5 py-2 text-xs text-[#efe5d0]"
                  >
                    <option value="crow-black">Raven Black &amp; Gold</option>
                    <option value="swan-ivory">Ivory Swan &amp; Silver</option>
                    <option value="owl-bronze">Barn Owl &amp; Bronze</option>
                  </select>
                </label>
              )}
            </div>
          </>
        )}

        {tab === 'personality' && (
          <>
            {settings.hogwartsHouse !== 'Unsorted' && (
              <div className="border border-[#c4a872]/25 bg-[#17130f] p-3.5">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-[#eadbc0]">
                    Active Bond: {settings.hogwartsHouse} · {settings.wandWood} Wand
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('house')}
                    className="text-[11px] text-[#c4a872] underline underline-offset-2 hover:text-[#f5ebd6]"
                  >
                    View
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[#a5967e]">
                  {settings.wandLength} {settings.wandWood}, {settings.wandCore}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#cfc1a5]">
                  {settings.wandPerk}
                </p>
              </div>
            )}

            <div>
              <p className="mb-2 text-[11px] text-[#a5967e]">Character Disposition</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['original', 'Original Diary Tom'],
                    ['mysterious', 'More Mysterious'],
                    ['conversational', 'More Conversational'],
                    ['intellectual', 'More Intellectual'],
                  ] as Array<[TomPersonalityPreset, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      updateSettings((prev) => ({
                        ...prev,
                        personality: {
                          ...PERSONALITY_PRESETS[id],
                          longTermMemoryEnabled: prev.personality.longTermMemoryEnabled,
                        },
                      }))
                    }
                    className={`border px-3 py-2 text-left text-[11px] transition-colors ${
                      settings.personality.preset === id
                        ? 'border-[#c4a872] bg-[#261f15] text-[#f5ebd6]'
                        : 'border-[#c4a872]/20 bg-[#16130f] text-[#b8a98e] hover:border-[#c4a872]/45'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <SliderRow
              label="Response Length"
              value={settings.personality.responseLength}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  personality: { ...prev.personality, responseLength: v },
                }))
              }
            />
            <SliderRow
              label="Formality"
              value={settings.personality.formality}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  personality: { ...prev.personality, formality: v },
                }))
              }
            />
            <SliderRow
              label="Conversational Intensity"
              value={settings.personality.intensity}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  personality: { ...prev.personality, intensity: v },
                }))
              }
            />
            <SliderRow
              label="Mystery & Subtext"
              value={settings.personality.mystery}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  personality: { ...prev.personality, mystery: v },
                }))
              }
            />
            <SliderRow
              label="Question Frequency"
              value={settings.personality.questionFrequency}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  personality: { ...prev.personality, questionFrequency: v },
                }))
              }
            />
            <SliderRow
              label="Past Entry Recall Frequency"
              value={settings.personality.memoryReferenceFrequency}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  personality: { ...prev.personality, memoryReferenceFrequency: v },
                }))
              }
            />
          </>
        )}

        {tab === 'sound' && (
          <>
            <div className="flex items-center justify-between border border-[#c4a872]/15 bg-[#16130f] p-3.5">
              <div>
                <p className="text-xs font-medium text-[#eadbc0]">Procedural Audio</p>
                <p className="text-[11px] text-[#9b8d74]">Disabled by default until enabled</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateSettings((prev) => ({
                    ...prev,
                    sound: { ...prev.sound, masterMuted: !prev.sound.masterMuted },
                  }))
                }
                className={`border px-3 py-1.5 text-xs ${
                  !settings.sound.masterMuted
                    ? 'border-[#c4a872] bg-[#2a2216] text-[#f5ebd6]'
                    : 'border-[#c4a872]/25 bg-[#14110e] text-[#8d806a]'
                }`}
              >
                {settings.sound.masterMuted ? 'Muted' : 'Enabled'}
              </button>
            </div>

            <SliderRow
              label="Master Volume"
              value={settings.sound.masterVolume}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  sound: { ...prev.sound, masterVolume: v },
                }))
              }
            />
            <SliderRow
              label="Environmental Ambience"
              value={settings.sound.ambientVolume}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  sound: { ...prev.sound, ambientVolume: v },
                }))
              }
            />
            <SliderRow
              label="Quill & Pen Scratching"
              value={settings.sound.writingVolume}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  sound: { ...prev.sound, writingVolume: v },
                }))
              }
            />
            <SliderRow
              label="Page Turns & Magical Chimes"
              value={settings.sound.effectsVolume}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  sound: { ...prev.sound, effectsVolume: v },
                }))
              }
            />
            <SliderRow
              label="Nocturnal Score"
              value={settings.sound.musicVolume}
              min={0}
              max={1}
              onChange={(v) =>
                updateSettings((prev) => ({
                  ...prev,
                  sound: { ...prev.sound, musicVolume: v },
                }))
              }
            />
          </>
        )}
      </div>
    </aside>
  );
}
