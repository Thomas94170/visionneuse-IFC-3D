import { describe, it, expect } from 'vitest';
import { buildTradeGroups, classifyElementTrade } from './TradeClassifier';

describe('classifyElementTrade', () => {
  it('classifies structural IFC classes into gros-oeuvre', () => {
    expect(classifyElementTrade({ ifcType: 'IFCWALLSTANDARDCASE' })).toBe(
      'gros-oeuvre',
    );
    expect(classifyElementTrade({ ifcType: 'IFCSLAB' })).toBe('gros-oeuvre');
    expect(classifyElementTrade({ ifcType: 'IFCCOLUMN' })).toBe('gros-oeuvre');
  });

  it('classifies doors and windows into menuiseries', () => {
    expect(classifyElementTrade({ ifcType: 'IFCDOOR' })).toBe('menuiseries');
    expect(classifyElementTrade({ ifcType: 'IFCWINDOWSTANDARDCASE' })).toBe(
      'menuiseries',
    );
  });

  it('classifies electrical and HVAC/plumbing classes accurately', () => {
    expect(classifyElementTrade({ ifcType: 'IFCLIGHTFIXTURE' })).toBe(
      'electricite',
    );
    expect(classifyElementTrade({ ifcType: 'IFCDUCTSEGMENT' })).toBe(
      'plomberie-cvc',
    );
    expect(classifyElementTrade({ ifcType: 'IFCPIPESEGMENT' })).toBe(
      'plomberie-cvc',
    );
  });

  it('uses keywords from properties/layers to disambiguate generic MEP or proxy elements', () => {
    expect(
      classifyElementTrade({
        ifcType: 'IFCFLOWTERMINAL',
        name: 'Prise 2P+T',
        layerName: 'ELEC-COURANT-FORT',
      }),
    ).toBe('electricite');

    expect(
      classifyElementTrade({
        ifcType: 'IFCFLOWTERMINAL',
        name: 'Lavabo céramique',
      }),
    ).toBe('plomberie-cvc');

    expect(
      classifyElementTrade({
        ifcType: 'IFCBUILDINGELEMENTPROXY',
        name: 'Peinture acrylique satinée',
      }),
    ).toBe('peinture');
  });

  it('classifies coverings into peinture and unknown proxies into autres', () => {
    expect(classifyElementTrade({ ifcType: 'IFCCOVERING' })).toBe('peinture');
    expect(
      classifyElementTrade({
        ifcType: 'IFCBUILDINGELEMENTPROXY',
        name: 'Objet divers',
      }),
    ).toBe('autres');
  });
});

describe('buildTradeGroups', () => {
  it('aggregates elementIds per trade and omits empty trades', () => {
    const groups = buildTradeGroups([
      { expressID: 1, tradeId: 'gros-oeuvre' },
      { expressID: 2, tradeId: 'gros-oeuvre' },
      { expressID: 3, tradeId: 'electricite' },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].id).toBe('gros-oeuvre');
    expect(groups[0].elementIds).toEqual([1, 2]);
    expect(groups[1].id).toBe('electricite');
    expect(groups[1].elementIds).toEqual([3]);
  });
});
