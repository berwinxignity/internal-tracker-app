export const family = {
  title: 'Child cards',
  progress: (done: number, all: number) => `${done} of ${all} done`,
  chip: (done: number, all: number) => `Child cards ${done}/${all}`,
  partOf: 'Part of',
  leave: 'Remove from parent',
  newChild: 'New child card title',
  add: 'Add',
  link: 'Link an existing card…',
  unlink: (cardId: string) => `Remove ${cardId} from this card`,
  activity: {
    added: 'added the child card',
    removed: 'removed the child card',
    left: 'took this card out of',
  },
}
