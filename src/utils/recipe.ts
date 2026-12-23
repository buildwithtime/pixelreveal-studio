import type {
  AnimationSettings,
  AsciiRenderSettings,
  AspectRatioMode,
  ExperienceRecipe,
  ExperienceSettings,
  GlowQuality,
  ImageTransform,
  StudioRecipe,
  TextPortraitRecipe,
  TextPortraitSettings,
  TitleOverlaySettings,
} from '../types.ts';

/**
 * Serializes ASCII studio settings to a portable JSON recipe.
 * Intentionally excludes ALL uploaded image or audio bytes for strict privacy.
 */
export function serializeRecipe(
  transform: ImageTransform,
  renderSettings: AsciiRenderSettings,
  animSettings: AnimationSettings,
  overlaySettings: TitleOverlaySettings,
): string {
  const { fontFamily: _omitFont, ...portableRender } = renderSettings;
  const recipe: StudioRecipe = {
    schema: 'pixelreveal-recipe/v1',
    transform: { ...transform },
    renderSettings: { ...portableRender },
    animSettings: { ...animSettings },
    overlaySettings: { ...overlaySettings },
  };
  return JSON.stringify(recipe, null, 2);
}

/**
 * Serializes Text Portrait Studio settings to a separate schema JSON recipe.
 * Intentionally excludes ALL uploaded image or audio bytes for strict privacy.
 */
export function serializeTextRecipe(
  transform: ImageTransform,
  textSettings: TextPortraitSettings,
  animSettings: AnimationSettings,
  glowQuality: GlowQuality,
  overlaySettings: TitleOverlaySettings,
): string {
  const recipe: TextPortraitRecipe = {
    schema: 'pixelreveal-text-recipe/v1',
    transform: { ...transform },
    textSettings: { ...textSettings, languages: [...textSettings.languages] },
    animSettings: {
      duration: animSettings.duration,
      revealFraction: animSettings.revealFraction,
      exitDissolve: animSettings.exitDissolve,
      particleDensity: animSettings.particleDensity,
      glowIntensity: animSettings.glowIntensity,
      subtleMotion: animSettings.subtleMotion,
    },
    glowQuality,
    overlaySettings: { ...overlaySettings },
  };
  return JSON.stringify(recipe, null, 2);
}

/**
 * Validates and parses a saved ASCII PixelReveal JSON recipe (v1).
 */
export function parseRecipe(jsonText: string): StudioRecipe {
  const raw = JSON.parse(jsonText) as Partial<StudioRecipe>;
  if (!raw || raw.schema !== 'pixelreveal-recipe/v1') {
    throw new Error('Invalid recipe file. Expected PixelReveal Studio schema v1.');
  }
  if (!raw.transform || !raw.renderSettings || !raw.animSettings || !raw.overlaySettings) {
    throw new Error('Recipe file is missing required settings sections.');
  }
  return raw as StudioRecipe;
}

/**
 * Serializes Creative Experience settings to a separate schema JSON recipe.
 * Intentionally excludes ALL uploaded image or audio bytes for strict privacy.
 */
export function serializeExperienceRecipe(
  aspectRatio: AspectRatioMode,
  experienceSettings: ExperienceSettings,
  animSettings: AnimationSettings,
  glowQuality: GlowQuality,
  overlaySettings: TitleOverlaySettings,
): string {
  const recipe: ExperienceRecipe = {
    schema: 'pixelreveal-experience-recipe/v1',
    aspectRatio,
    experienceSettings: { ...experienceSettings, languages: [...experienceSettings.languages] },
    animSettings: {
      duration: animSettings.duration,
      exitDissolve: animSettings.exitDissolve,
      particleDensity: animSettings.particleDensity,
      glowIntensity: animSettings.glowIntensity,
      subtleMotion: animSettings.subtleMotion,
    },
    glowQuality,
    overlaySettings: { ...overlaySettings },
  };
  return JSON.stringify(recipe, null, 2);
}

/**
 * Backward-compatible parser accepting ASCII (`pixelreveal-recipe/v1`),
 * Text Portrait (`pixelreveal-text-recipe/v1`), and Creative Experience
 * (`pixelreveal-experience-recipe/v1`) recipes.
 */
export function parseAnyRecipe(jsonText: string): StudioRecipe | TextPortraitRecipe | ExperienceRecipe {
  const raw = JSON.parse(jsonText) as { schema?: string };
  if (raw?.schema === 'pixelreveal-text-recipe/v1') {
    const tr = raw as Partial<TextPortraitRecipe>;
    if (!tr.transform || !tr.textSettings || !tr.animSettings || !tr.overlaySettings) {
      throw new Error('Text Portrait recipe is missing required settings sections.');
    }
    return tr as TextPortraitRecipe;
  }
  if (raw?.schema === 'pixelreveal-experience-recipe/v1') {
    const er = raw as Partial<ExperienceRecipe>;
    if (!er.aspectRatio || !er.experienceSettings || !er.animSettings || !er.overlaySettings) {
      throw new Error('Creative Experience recipe is missing required settings sections.');
    }
    return er as ExperienceRecipe;
  }
  return parseRecipe(jsonText);
}
