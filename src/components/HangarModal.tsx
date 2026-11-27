import React from 'react';
import { Check, Lock, Shield, Sparkles, X, Zap } from 'lucide-react';
import { SHIPS } from '../data/ships';
import { PlayerProgress, ShipId, ShipSpec } from '../types/game';
import { ShipPreviewCanvas } from './ShipPreviewCanvas';

interface HangarModalProps {
  progress: PlayerProgress;
  onSelectShip: (shipId: ShipId) => void;
  onUnlockWithCredits: (shipId: ShipId) => void;
  onClose: () => void;
}

const STAT_LABELS: Array<{ key: keyof ShipSpec['stats']; label: string }> = [
  { key: 'speed', label: 'Velocidad' },
  { key: 'fireRate', label: 'Cadencia' },
  { key: 'power', label: 'Potencia' },
  { key: 'armor', label: 'Blindaje' },
];

export const HangarModal: React.FC<HangarModalProps> = ({
  progress,
  onSelectShip,
  onUnlockWithCredits,
  onClose,
}) => {
  const selectedShip = SHIPS.find((s) => s.id === progress.selectedShip) ?? SHIPS[0];
  const [inspectedId, setInspectedId] = React.useState<ShipId>(selectedShip.id);
  const inspected = SHIPS.find((s) => s.id === inspectedId) ?? selectedShip;

  const isUnlocked = progress.unlockedShips.includes(inspected.id);
  const isEquipped = progress.selectedShip === inspected.id;
  const canAfford = progress.credits >= inspected.unlockCost;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060913]/85 p-3 sm:p-6 backdrop-blur-md">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0D1322] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Hangar de Flota
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              {progress.unlockedShips.length} de {SHIPS.length} naves desbloqueadas ·{' '}
              <span className="font-mono-num text-amber-400">
                {progress.credits.toLocaleString('es-ES')} CR disponibles
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar hangar"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Ship Roster Grid */}
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-6 lg:col-span-7 lg:content-start">
            {SHIPS.map((ship) => {
              const unlocked = progress.unlockedShips.includes(ship.id);
              const equipped = progress.selectedShip === ship.id;
              const active = inspected.id === ship.id;

              return (
                <button
                  key={ship.id}
                  type="button"
                  onClick={() => setInspectedId(ship.id)}
                  className={`group relative flex flex-col items-center rounded-xl border p-3 text-center transition-all ${
                    active
                      ? 'border-amber-400/70 bg-slate-800/80'
                      : 'border-white/10 bg-slate-900/60 hover:border-white/20 hover:bg-slate-900'
                  }`}
                >
                  <div className="relative mb-2 flex h-20 w-20 items-center justify-center">
                    <ShipPreviewCanvas
                      shipId={ship.id}
                      size={80}
                      scale={1.05}
                      locked={!unlocked}
                      animated={active || equipped}
                    />
                    {!unlocked && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/85 border border-white/15">
                          <Lock className="h-4 w-4 text-slate-300" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="w-full truncate font-display text-sm font-semibold text-white">
                    {ship.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400 truncate w-full">
                    {equipped
                      ? 'Equipada'
                      : unlocked
                      ? ship.role
                      : `${ship.unlockCost} CR`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Ship Inspector */}
          <div className="flex flex-col justify-between border-t border-white/10 bg-[#0A0F1C] p-5 sm:p-6 lg:col-span-5 lg:border-t-0 lg:border-l">
            <div>
              <div className="flex items-center gap-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#060913]">
                  <ShipPreviewCanvas
                    shipId={inspected.id}
                    size={90}
                    scale={1.25}
                    locked={!isUnlocked}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-sky-400">
                    {inspected.role}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white truncate">
                    {inspected.name}
                  </h3>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                    <span>Casco {inspected.maxHp}</span>
                    <span aria-hidden="true">·</span>
                    <span>Escudo {inspected.maxShield}</span>
                  </div>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                {inspected.description}
              </p>

              {/* Stat Bars */}
              <div className="mt-5 space-y-2.5">
                {STAT_LABELS.map(({ key, label }) => {
                  const val = inspected.stats[key];
                  return (
                    <div key={key} className="flex items-center gap-3">
                      <span className="w-20 text-xs text-slate-400">{label}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${val * 10}%`,
                            backgroundColor: inspected.primaryColor,
                          }}
                        />
                      </div>
                      <span className="w-7 text-right font-mono-num text-xs text-slate-300">
                        {val}/10
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Special Ability */}
              <div className="mt-5 rounded-xl border border-white/10 bg-slate-900/60 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Zap className="h-3.5 w-3.5" />
                  <span>Habilidad Especial: {inspected.specialName}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {inspected.specialDescription}
                </p>
              </div>
            </div>

            {/* Action Footer */}
            <div className="mt-6 pt-4 border-t border-white/10">
              {isUnlocked ? (
                <button
                  type="button"
                  onClick={() => onSelectShip(inspected.id)}
                  disabled={isEquipped}
                  className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                    isEquipped
                      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 cursor-default'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  {isEquipped ? (
                    <>
                      <Check className="h-4 w-4" />
                      Nave Equipada
                    </>
                  ) : (
                    <>
                      <Shield className="h-4 w-4" />
                      Elegir esta Nave
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-400">
                    Requisito: <span className="text-slate-200">{inspected.unlockConditionText}</span>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onUnlockWithCredits(inspected.id)}
                    className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                      canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'border border-white/10 bg-slate-900 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    {canAfford
                      ? `Desbloquear ahora (${inspected.unlockCost} CR)`
                      : `Faltan ${(inspected.unlockCost - progress.credits).toLocaleString('es-ES')} CR`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
