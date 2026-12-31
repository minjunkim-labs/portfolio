// The names of the regions in small discs, 26 x 26 for a syllable. Drawn once from the font of the site (Pretendard, OFL 1.1), because the pictures are also made where no canvas is.
// Six discs a letter in the alphabet of base64url, like the names of visitors (pad.ts).
const SYLLABLES: Record<string, string> = {
  경: "AAAAAAAHAAABwH_wcB_8HAf__wAB_8AA__AAOBwAHgcAD3_AD5_wD8f8D-AHAeABwEAcAAB_8AB__gA-B8APAHADgBwA8A8AH5_AA__gAH_gAAAAA",
  인: "AAAAAAAHAAABwA_AcA_4HAf_BwHh4cDwOHA8DhwPA4cDwOHAeHhwH_wcA_4HAD8BwAAAcAAAHADgBwA4AcAOAAADgAAA4AAAP__gD__4A__-AAAAA",
  강: "AAAAAAAOAAADgH_w4B_8OAf_DgADw4AA8PwAeD8AHg_AHwOAD4DgD8A4D-AOAeADgEAAAAD_4AD__AA-D4AeAOAHgDgB4A4APh-AB__AAP_AAAAAA",
  원: "AAAAAAAHAB8BwB_wcA_-HAODhwHg4cA4OHAP_hwB_wcAHwHAAAJwP_-cD__nA_8BwAPP8ADz_AA8_wB_AcAcAHAHAAABwAAAf__AH__4B__-AAAAA",
  충: "AAAAAAMAAAHgAAB4AA___AP__wAD4AAA_AAA_4AD_P8B_h_gPAHwAAAAD___w___8P___AAeAAAPwAA__gAf_-AHAHgDwA4AeAeAH__AAf_gAAAAA",
  북: "AAAAAAAAAHADgBwA4Af_-AH__gBwB4AcAOAH__gB__4Af_-AAAAAAAAAD___w___8AB4AAAeAAH__gD__4A__-AAADgAAA4AAAOAAADgAAA4AAAAA",
  남: "AAAAAAAOAcADgHAA4BwAOAcADgHAA_BwAPwcAD8HAA4B4fOAf_zgH_84B_AOAAADgAAAAAf_-AH__gB__4AeAOAHgDgB4A4Af_-AH__gB__4AAAAA",
  대: "AAAOAADzgAA84H_POB_zzgf884HAPOBwDzgcA84HAPOBwD_gcA_4HAP-BwDzgcA84HAPOB_7zgf-84H_vOAADzgAA84AAPOAADzgAAA4AAAOAAAAA",
  전: "AAAAAAAHAAABwH_8cB__HAf_xwAeAcAHgPAB4fwAfH8AP4PAH-BwDz4cD8fHA-DxwGAIcAAAHADgBwA8AcAPAAADwAAA8AAAP__AD__4A__-AAAAA",
  광: "AAAAAAAOAf_jgH_44B_-OAADjgAA48AOOPwDjj8A448AOAOAD_7gP_-4D__OAAADgAAAAAH_4AD__AB8D4AcAOAHADgB8D4AP_8AB_-AAB4AAAAAA",
  주: "AAAAAAAAAP__wD__8A__-AAPgAAD8AAB_gAB98AB-P4B_B_APAHwAAAAAAAAA___8P___D___gAHAAABwAAAcAAAHAAABwAAAcAAAHAAABwAAAAAA",
  구: "AAAAAAAAAAAAAD__4A__-AAAHgAAA4AAAOAAADgAAA4AAAeAAAHgAAB4D___w___8P__-AAcAAAHAAABwAAAcAAAHAAABwAAAcAAAHAAABwAAAAAA",
  울: "AAAAAAeAAB__AB__4AeAfAPADwB4A8Af_-AD__AAD8AAAAAA___8P___AAeAAAHgAB__8Af__AH__wAAA8Af__AH__wBwAAAf__AH__wB__8AAAAA",
  산: "AAAAAAAOAAADgAOA4ADgOAA4DgAOA4AHgOAB8D8AfA_gP4P4HvDgDx84D8fOAeBzgGAA4AAAOADgDgA4A4AOAAADgAAA4AAAP__AD__wA__8AAAAA",
  부: "AAAAAAAAAPADgDwA4A8AeAP__gD__4A8AeAPADgDwA4A__-AP__gB__4AAAAAAAAAP___D___w___4ABwAAAcAAAHAAABwAAAcAAAHAAABwAAAAAA",
  제: "AAAOAABzgAAc4H_3OB_9zgf-c4AcHOAHBzgBwc4A8_OAPPzgD784A-HOAfhzgHcc4D3nOB49zg-Pc4HB3OBgBzgAAc4AAHOAABzgAAM4AAAOAAAAA",
};
export const SYLLABLE = 26;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
/** The small discs of a name that show something, from its upper left corner. */
export const spell = (name: string) =>
  [...name].flatMap((syllable, n) =>
    [...SYLLABLES[syllable]!].flatMap((letter, i) =>
      Array.from({ length: 6 }, (_, b) => i * 6 + b)
        .filter((at) => (LETTERS.indexOf(letter) >> (5 - (at % 6))) & 1)
        .map((at) => [n * (SYLLABLE + 1) + (at % SYLLABLE), Math.floor(at / SYLLABLE)] as const),
    ),
  );
