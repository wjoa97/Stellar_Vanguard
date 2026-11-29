import React from 'react';
import { Music, Smartphone, Volume2, VolumeX } from 'lucide-react';

interface SettingsSwitchesProps {
  muted: boolean;
  musicMuted: boolean;
  volume: number;
  vibrationEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onChangeVolume: (volume: number) => void;
  onToggleVibration: () => void;
}

interface SwitchRowProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  icon,
  label,
  description,
  enabled,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={enabled}
    onClick={onToggle}
    className="flex w-full min-h-[52px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/65 px-3.5 py-2.5 text-left hover:bg-slate-900 transition-colors"
  >
    <div className="flex items-center gap-3 min-w-0">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-200">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-white truncate">{label}</div>
        <div className="text-xs text-slate-400 truncate">{description}</div>
      </div>
    </div>

    <div
      aria-hidden="true"
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        enabled ? 'bg-amber-500' : 'bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </div>
  </button>
);

export const SettingsSwitches: React.FC<SettingsSwitchesProps> = ({
  muted,
  musicMuted,
  volume,
  vibrationEnabled,
  onToggleMute,
  onToggleMusicMute,
  onChangeVolume,
  onToggleVibration,
}) => {
  const volumePercent = Math.round(volume * 100);

  return (
    <div className="space-y-2.5">
      {/* Master Volume Slider */}
      <div className="rounded-xl border border-white/10 bg-slate-900/65 px-3.5 py-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-200">
              {volumePercent === 0 ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-sky-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-white truncate">Volumen general</div>
              <div className="text-xs text-slate-400 truncate">Nivel de música y efectos</div>
            </div>
          </div>
          <span className="shrink-0 font-mono-num text-xs font-semibold text-amber-400">
            {volumePercent}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={volumePercent}
          onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
          aria-label="Volumen general"
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-amber-400"
        />
      </div>

      <SwitchRow
        icon={<Music className="h-4 w-4 text-sky-400" />}
        label="Música de combate"
        description="Synthwave dinámico según intensidad"
        enabled={!musicMuted}
        onToggle={onToggleMusicMute}
      />
      <SwitchRow
        icon={<Volume2 className="h-4 w-4 text-amber-400" />}
        label="Efectos de sonido"
        description="Disparos, explosiones y alertas"
        enabled={!muted}
        onToggle={onToggleMute}
      />
      <SwitchRow
        icon={<Smartphone className="h-4 w-4 text-emerald-400" />}
        label="Vibración háptica"
        description="Respuesta física en impactos y jefes"
        enabled={vibrationEnabled}
        onToggle={onToggleVibration}
      />
    </div>
  );
};
