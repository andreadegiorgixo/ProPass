import { Score } from '../generator/generator';

export type Scorer = (password: string, context?: string[]) => Score;

let loading: Promise<Scorer> | undefined;

/** zxcvbn e i suoi dizionari sono grandi: si scaricano al primo uso. */
export function loadScorer(): Promise<Scorer> {
  loading ??= Promise.all([
    import('@zxcvbn-ts/core'),
    import('@zxcvbn-ts/language-common'),
    import('@zxcvbn-ts/language-en'),
  ]).then(([core, common, english]) => {
    const zxcvbn = new core.ZxcvbnFactory({
      dictionary: { ...common.dictionary, ...english.dictionary },
      graphs: common.adjacencyGraphs,
    });
    return (password, context) => zxcvbn.check(password.slice(0, 100), context).score as Score;
  });
  return loading;
}
