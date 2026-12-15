import React from 'react';
import { PixelAppearance, VisibleMood } from '../types';

interface TokenOcagiCrestProps {
  size?: number;
  className?: string;
}

/**
 * 2 Numaralı Token Ocağı Arması: Çapraz kobalt mavisi kazmalar ve mesai turuncusu terminal imleci.
 */
export const TokenOcagiCrest: React.FC<TokenOcagiCrestProps> = ({
  size = 24,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixelated select-none shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect x="0" y="0" width="16" height="16" fill="#161922" />
    <rect x="0" y="0" width="16" height="1" fill="#2B6CB0" />
    <rect x="0" y="15" width="16" height="1" fill="#2B6CB0" />
    <rect x="0" y="0" width="1" height="16" fill="#2B6CB0" />
    <rect x="15" y="0" width="1" height="16" fill="#2B6CB0" />

    {/* Pickaxe 1 handle */}
    <rect x="3" y="12" width="1" height="1" fill="#B45309" />
    <rect x="4" y="11" width="1" height="1" fill="#D99B26" />
    <rect x="5" y="10" width="1" height="1" fill="#B45309" />
    <rect x="6" y="9" width="1" height="1" fill="#D99B26" />
    <rect x="7" y="8" width="1" height="1" fill="#B45309" />
    <rect x="8" y="7" width="1" height="1" fill="#D99B26" />
    <rect x="9" y="6" width="1" height="1" fill="#B45309" />
    <rect x="10" y="5" width="1" height="1" fill="#D99B26" />

    {/* Pickaxe 2 handle */}
    <rect x="12" y="12" width="1" height="1" fill="#B45309" />
    <rect x="11" y="11" width="1" height="1" fill="#D99B26" />
    <rect x="10" y="10" width="1" height="1" fill="#B45309" />
    <rect x="9" y="9" width="1" height="1" fill="#D99B26" />
    <rect x="8" y="8" width="1" height="1" fill="#D99B26" />
    <rect x="7" y="7" width="1" height="1" fill="#B45309" />
    <rect x="6" y="6" width="1" height="1" fill="#D99B26" />
    <rect x="5" y="5" width="1" height="1" fill="#B45309" />

    {/* Pickaxe 1 cobalt head */}
    <rect x="8" y="2" width="2" height="1" fill="#2B6CB0" />
    <rect x="9" y="3" width="2" height="1" fill="#6DB3F2" />
    <rect x="10" y="4" width="2" height="1" fill="#2B6CB0" />
    <rect x="11" y="5" width="2" height="1" fill="#6DB3F2" />
    <rect x="12" y="6" width="1" height="2" fill="#2B6CB0" />

    {/* Pickaxe 2 cobalt head */}
    <rect x="6" y="2" width="2" height="1" fill="#2B6CB0" />
    <rect x="5" y="3" width="2" height="1" fill="#6DB3F2" />
    <rect x="4" y="4" width="2" height="1" fill="#2B6CB0" />
    <rect x="3" y="5" width="2" height="1" fill="#6DB3F2" />
    <rect x="3" y="6" width="1" height="2" fill="#2B6CB0" />

    {/* Orange terminal cursor (>_ ) */}
    <rect x="5" y="11" width="1" height="1" fill="#E06D3B" />
    <rect x="6" y="12" width="1" height="1" fill="#F6A984" />
    <rect x="5" y="13" width="1" height="1" fill="#E06D3B" />
    <rect x="8" y="12" width="3" height="2" fill="#E06D3B" />
    <rect x="8" y="12" width="1" height="2" fill="#F6A984" />
  </svg>
);

interface PixelSpriteProps {
  pixel: PixelAppearance;
  size?: number;
  animate?: boolean;
  isWalking?: boolean;
  walkFrame?: 0 | 1;
  facing?: 'left' | 'right';
  isSitting?: boolean;
  visibleMood?: VisibleMood;
  isOffDuty?: boolean;
  className?: string;
}

/**
 * 16x18 crisp SVG pixel-art character sprite with sitting, standing, 2-frame walking animations,
 * and mood-reactive pixel facial expressions.
 */
export const PixelSprite: React.FC<PixelSpriteProps> = ({
  pixel,
  size = 48,
  animate = false,
  isWalking = false,
  walkFrame = 0,
  facing = 'right',
  isSitting = false,
  visibleMood = 'odakli',
  isOffDuty = false,
  className = '',
}) => {
  const { hairStyle, hairColor, skinTone, outfitColor, accessory } = pixel;

  const darken = (hex: string, amount = 28) => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const num = parseInt(clean, 16);
    const r = Math.max(0, ((num >> 16) & 0xff) - amount);
    const g = Math.max(0, ((num >> 8) & 0xff) - amount);
    const b = Math.max(0, (num & 0xff) - amount);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  };

  const hairShadow = darken(hairColor, 26);
  const outfitShadow = darken(outfitColor, 32);
  const skinShadow = darken(skinTone, 22);

  // Walking stride offsets
  const bobY = isWalking ? (walkFrame === 0 ? 0 : -1) : 0;
  const leftLegY = isWalking ? (walkFrame === 0 ? 14 : 15) : 15;
  const rightLegY = isWalking ? (walkFrame === 0 ? 15 : 14) : 15;
  const leftArmY = isWalking ? (walkFrame === 0 ? 10 : 8) : 9;
  const rightArmY = isWalking ? (walkFrame === 0 ? 8 : 10) : 9;

  const isSleepy = visibleMood === 'yorgun';
  const isTense = visibleMood === 'stresli' || visibleMood === 'gergin';
  const isFrowning = visibleMood === 'kuskun' || visibleMood === 'gergin';
  const isSmiling = visibleMood === 'mutlu';

  return (
    <svg
      width={size}
      height={Math.round((size * 18) / 16)}
      viewBox="0 0 16 18"
      shapeRendering="crispEdges"
      style={{
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
      }}
      className={`pixelated select-none ${
        animate && !isWalking && !isOffDuty ? 'animate-pixel-bob' : ''
      } ${isOffDuty ? 'opacity-45 grayscale-[35%]' : ''} ${className}`}
      aria-hidden="true"
    >
      {/* Subtle floor shadow */}
      <rect x="4" y="16" width="8" height="2" fill="rgba(15, 23, 42, 0.28)" />

      {/* Legs & Shoes */}
      {isSitting ? (
        <>
          <rect x="5" y="13" width="6" height="2" fill="#334155" />
          <rect x="4" y="14" width="2" height="2" fill="#1E293B" />
          <rect x="10" y="14" width="2" height="2" fill="#1E293B" />
        </>
      ) : (
        <>
          <rect x="5" y="13" width="2" height="2" fill="#334155" />
          <rect x="9" y="13" width="2" height="2" fill="#334155" />
          <rect x="7" y="13" width="2" height="1" fill="#1E293B" />
          <rect
            x={isWalking && walkFrame === 0 ? 4 : 5}
            y={leftLegY}
            width="2"
            height="2"
            fill="#1E293B"
          />
          <rect
            x={isWalking && walkFrame === 1 ? 10 : 9}
            y={rightLegY}
            width="2"
            height="2"
            fill="#1E293B"
          />
        </>
      )}

      <g transform={`translate(0, ${bobY})`}>
        {/* Torso / Outfit */}
        <rect x="4" y="9" width="8" height="4" fill={outfitColor} />
        <rect x="4" y="12" width="8" height="1" fill={outfitShadow} />
        <rect x="7" y="9" width="2" height="1" fill="#F8FAFC" />

        {/* Arms & Hands */}
        <rect x="3" y={leftArmY} width="1" height="3" fill={outfitShadow} />
        <rect x="12" y={rightArmY} width="1" height="3" fill={outfitShadow} />
        <rect x="3" y={leftArmY + 3} width="1" height="1" fill={skinTone} />
        <rect x="12" y={rightArmY + 3} width="1" height="1" fill={skinTone} />

        {/* Neck & Head Base */}
        <rect x="7" y="8" width="2" height="1" fill={skinShadow} />
        <rect x="4" y="3" width="8" height="5" fill={skinTone} />
        <rect x="5" y="8" width="6" height="1" fill={skinTone} />
        <rect x="4" y="7" width="1" height="1" fill={skinShadow} />
        <rect x="11" y="7" width="1" height="1" fill={skinShadow} />

        {/* Eyes & Mood Brows */}
        {isSleepy ? (
          <>
            {/* Half-closed sleepy eyes */}
            <rect x="5" y="5" width="2" height="1" fill={skinShadow} />
            <rect x="9" y="5" width="2" height="1" fill={skinShadow} />
            <rect x="5" y="6" width="2" height="1" fill="#0F172A" />
            <rect x="9" y="6" width="2" height="1" fill="#0F172A" />
          </>
        ) : (
          <>
            <rect x="5" y="5" width="1" height="2" fill="#0F172A" />
            <rect x="10" y="5" width="1" height="2" fill="#0F172A" />
            <rect x="5" y="5" width="1" height="1" fill="#334155" />
            <rect x="10" y="5" width="1" height="1" fill="#334155" />
          </>
        )}

        {isTense && (
          <>
            {/* Furrowed tense brows */}
            <rect x="5" y="4" width="1" height="1" fill="#1E293B" />
            <rect x="6" y="4" width="1" height="1" fill="#475569" />
            <rect x="9" y="4" width="1" height="1" fill="#475569" />
            <rect x="10" y="4" width="1" height="1" fill="#1E293B" />
          </>
        )}

        {/* Mood Mouth Expression */}
        {isSmiling && (
          <>
            <rect x="6" y="7" width="1" height="1" fill="#7C2D12" />
            <rect x="7" y="7" width="2" height="1" fill="#9A3412" />
            <rect x="9" y="7" width="1" height="1" fill="#7C2D12" />
          </>
        )}
        {isFrowning && (
          <>
            <rect x="6" y="7" width="4" height="1" fill="#334155" />
            <rect x="5" y="8" width="1" height="1" fill="#334155" />
            <rect x="10" y="8" width="1" height="1" fill="#334155" />
          </>
        )}
        {visibleMood === 'stresli' && (
          <rect x="6" y="7" width="4" height="1" fill="#991B1B" />
        )}

        {/* Hair Styles */}
        {hairStyle === 'short' && (
          <>
            <rect x="4" y="2" width="8" height="2" fill={hairColor} />
            <rect x="3" y="3" width="1" height="2" fill={hairShadow} />
            <rect x="12" y="3" width="1" height="2" fill={hairShadow} />
          </>
        )}

        {hairStyle === 'spiky' && (
          <>
            <rect x="4" y="2" width="8" height="2" fill={hairColor} />
            <rect x="4" y="1" width="2" height="1" fill={hairColor} />
            <rect x="7" y="1" width="2" height="1" fill={hairColor} />
            <rect x="10" y="1" width="2" height="1" fill={hairColor} />
            <rect x="3" y="3" width="1" height="2" fill={hairShadow} />
            <rect x="12" y="3" width="1" height="2" fill={hairShadow} />
          </>
        )}

        {hairStyle === 'parted' && (
          <>
            <rect x="4" y="2" width="8" height="1" fill={hairColor} />
            <rect x="4" y="3" width="5" height="1" fill={hairColor} />
            <rect x="10" y="3" width="2" height="1" fill={hairShadow} />
            <rect x="3" y="3" width="1" height="3" fill={hairShadow} />
            <rect x="12" y="3" width="1" height="2" fill={hairShadow} />
          </>
        )}

        {hairStyle === 'bob' && (
          <>
            <rect x="4" y="2" width="8" height="2" fill={hairColor} />
            <rect x="3" y="3" width="1" height="5" fill={hairColor} />
            <rect x="12" y="3" width="1" height="5" fill={hairColor} />
            <rect x="3" y="7" width="1" height="1" fill={hairShadow} />
            <rect x="12" y="7" width="1" height="1" fill={hairShadow} />
          </>
        )}

        {hairStyle === 'long' && (
          <>
            <rect x="4" y="2" width="8" height="2" fill={hairColor} />
            <rect x="3" y="3" width="1" height="7" fill={hairColor} />
            <rect x="12" y="3" width="1" height="7" fill={hairColor} />
            <rect x="3" y="9" width="1" height="1" fill={hairShadow} />
            <rect x="12" y="9" width="1" height="1" fill={hairShadow} />
          </>
        )}

        {hairStyle === 'bun' && (
          <>
            <rect x="6" y="0" width="4" height="2" fill={hairShadow} />
            <rect x="4" y="2" width="8" height="2" fill={hairColor} />
            <rect x="3" y="3" width="1" height="3" fill={hairColor} />
            <rect x="12" y="3" width="1" height="3" fill={hairColor} />
          </>
        )}

        {/* Accessories */}
        {accessory === 'glasses' && (
          <>
            <rect x="4" y="5" width="3" height="2" fill="none" stroke="#1E293B" strokeWidth="0.7" />
            <rect x="9" y="5" width="3" height="2" fill="none" stroke="#1E293B" strokeWidth="0.7" />
            <rect x="7" y="5" width="2" height="1" fill="#1E293B" />
          </>
        )}

        {accessory === 'visor' && (
          <>
            <rect x="4" y="5" width="8" height="2" fill="#0EA5E9" opacity="0.85" />
            <rect x="5" y="5" width="2" height="1" fill="#E0F2FE" />
          </>
        )}

        {accessory === 'headphones' && (
          <>
            <rect x="4" y="1" width="8" height="1" fill="#0F172A" />
            <rect x="2" y="4" width="2" height="3" fill="#0F172A" />
            <rect x="12" y="4" width="2" height="3" fill="#0F172A" />
            <rect x="2" y="5" width="1" height="1" fill="#38BDF8" />
            <rect x="13" y="5" width="1" height="1" fill="#38BDF8" />
          </>
        )}

        {accessory === 'cap' && (
          <>
            <rect x="4" y="1" width="8" height="2" fill="#0F172A" />
            <rect x="4" y="2" width="10" height="1" fill="#334155" />
            <rect x="6" y="1" width="2" height="1" fill="#F59E0B" />
          </>
        )}
      </g>
    </svg>
  );
};

export const PixelDeskProp: React.FC<{
  accentColor: string;
  occupied?: boolean;
  stressLevel?: number;
  lampsOn?: boolean;
  offDuty?: boolean;
}> = ({
  accentColor,
  occupied = true,
  stressLevel = 25,
  lampsOn = false,
  offDuty = false,
}) => {
  const showClutter = stressLevel >= 55;
  const screenActive = occupied && !offDuty;
  const lampGlow = lampsOn && !offDuty;

  return (
    <svg
      width="82"
      height="40"
      viewBox="0 0 41 20"
      shapeRendering="crispEdges"
      className="pixelated select-none"
      aria-hidden="true"
    >
      {/* Warm night desk lamp glow cone */}
      {lampGlow && (
        <polygon
          points="36,3 28,10 40,10"
          fill="rgba(253, 224, 71, 0.22)"
        />
      )}

      {/* Empty Chair Backrest visible behind desk */}
      <rect x="16" y="0" width="9" height="4" fill="#334155" />
      <rect x="17" y="1" width="7" height="2" fill="#475569" />

      {/* Desk surface */}
      <rect x="2" y="9" width="37" height="3" fill={offDuty ? '#94A3B8' : '#CBD5E1'} />
      <rect x="2" y="12" width="37" height="2" fill={offDuty ? '#64748B' : '#94A3B8'} />
      {/* Desk legs */}
      <rect x="4" y="14" width="2" height="6" fill="#475569" />
      <rect x="35" y="14" width="2" height="6" fill="#475569" />

      {/* Stressed desk clutter: stacked papers & extra cup */}
      {showClutter && (
        <>
          <rect x="3" y="6" width="4" height="3" fill="#F8FAFC" />
          <rect x="3" y="5" width="4" height="1" fill="#E2E8F0" />
          <rect x="4" y="4" width="3" height="1" fill="#FCA5A5" />
          <rect x="31" y="7" width="2" height="2" fill="#FDE68A" />
        </>
      )}

      {/* Monitor 1 */}
      <rect x="8" y="2" width="11" height="6" fill="#0F172A" />
      <rect
        x="9"
        y="3"
        width="9"
        height="4"
        fill={screenActive ? '#1E293B' : '#090D16'}
        className={screenActive ? 'animate-pixel-screen' : ''}
      />
      {screenActive && (
        <>
          <rect x="10" y="4" width="5" height="1" fill={accentColor} />
          <rect x="10" y="6" width="3" height="1" fill="#38BDF8" />
        </>
      )}
      <rect x="12" y="8" width="3" height="1" fill="#64748B" />

      {/* Monitor 2 */}
      <rect x="22" y="3" width="9" height="5" fill="#0F172A" />
      <rect
        x="23"
        y="4"
        width="7"
        height="3"
        fill={screenActive ? '#1E293B' : '#090D16'}
      />
      {screenActive && <rect x="24" y="5" width="4" height="1" fill="#34D399" />}
      <rect x="25" y="8" width="3" height="1" fill="#64748B" />

      {/* Coffee mug */}
      <rect x="33" y="7" width="3" height="2" fill="#F8FAFC" />
      <rect x="36" y="7" width="1" height="1" fill="#CBD5E1" />

      {/* Pixel Desk Lamp (illuminated at evening/night when on duty) */}
      <rect x="37" y="4" width="2" height="5" fill="#475569" />
      <rect x="35" y="2" width="4" height="2" fill={lampGlow ? '#FACC15' : '#64748B'} />
      {lampGlow && <rect x="36" y="3" width="2" height="1" fill="#FEF08A" />}
    </svg>
  );
};

export const PixelPlantProp: React.FC = () => (
  <svg width="28" height="32" viewBox="0 0 14 16" shapeRendering="crispEdges" className="pixelated" aria-hidden="true">
    <rect x="4" y="11" width="6" height="4" fill="#B45309" />
    <rect x="3" y="10" width="8" height="2" fill="#D97706" />
    <rect x="6" y="4" width="2" height="6" fill="#15803D" />
    <rect x="3" y="5" width="3" height="3" fill="#22C55E" />
    <rect x="8" y="6" width="3" height="3" fill="#16A34A" />
    <rect x="5" y="2" width="4" height="3" fill="#4ADE80" />
  </svg>
);

export const PixelCoffeeStationProp: React.FC = () => (
  <svg width="56" height="44" viewBox="0 0 28 22" shapeRendering="crispEdges" className="pixelated" aria-hidden="true">
    {/* Counter */}
    <rect x="1" y="12" width="26" height="10" fill="#334155" />
    <rect x="1" y="11" width="26" height="2" fill="#94A3B8" />
    {/* Espresso Machine */}
    <rect x="4" y="4" width="8" height="7" fill="#0F172A" />
    <rect x="5" y="5" width="6" height="2" fill="#38BDF8" />
    <rect x="6" y="8" width="4" height="3" fill="#78350F" />
    {/* Water Cooler / Dispenser */}
    <rect x="15" y="3" width="5" height="8" fill="#E2E8F0" />
    <rect x="16" y="0" width="3" height="3" fill="#60A5FA" />
    {/* Cups */}
    <rect x="22" y="8" width="3" height="3" fill="#F8FAFC" />
  </svg>
);

export const PixelMeetingTableProp: React.FC = () => (
  <svg width="104" height="52" viewBox="0 0 52 26" shapeRendering="crispEdges" className="pixelated" aria-hidden="true">
    {/* Chairs top & bottom */}
    <rect x="12" y="1" width="7" height="3" fill="#475569" />
    <rect x="33" y="1" width="7" height="3" fill="#475569" />
    <rect x="12" y="21" width="7" height="3" fill="#475569" />
    <rect x="33" y="21" width="7" height="3" fill="#475569" />
    {/* Table surface */}
    <rect x="4" y="5" width="44" height="14" fill="#92400E" />
    <rect x="5" y="6" width="42" height="12" fill="#B45309" />
    {/* Table legs / shadow */}
    <rect x="6" y="19" width="4" height="4" fill="#451A03" />
    <rect x="42" y="19" width="4" height="4" fill="#451A03" />
    {/* Laptop & blueprint on table */}
    <rect x="18" y="9" width="10" height="6" fill="#E2E8F0" />
    <rect x="20" y="10" width="6" height="1" fill="#4F46E5" />
    <rect x="20" y="12" width="4" height="1" fill="#059669" />
    <rect x="32" y="10" width="6" height="4" fill="#1E293B" />
  </svg>
);
