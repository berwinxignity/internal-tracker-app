import { useSyncExternalStore } from 'react'
import * as data from '../data/cardDetails'
import { isSameContent, toPlainText, type RichContent } from '../richContent'
import { useKanban, type Card } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export type { Author, Comment, CommentImage, Pin, Step } from '../data/cardDetails'

const useAllDetails = () => useSyncExternalStore(data.detailsStore.subscribe, data.detailsStore.get)

/** The words written on any card, for searching: description, steps and comments. */
export function useCardTexts() {
  const { tenantId } = useTenant()
  useAllDetails()
  return (cardId: string) => {
    const { description, steps, comments } = data.getDetails(data.toDetailsKey(tenantId, cardId))
    return {
      description: toPlainText(description),
      steps: steps.map((step) => step.text),
      comments: comments.filter((comment) => !comment.isDeleted).map((comment) => toPlainText(comment.text)),
    }
  }
}

export function useCommentCount(cardId: string) {
  const key = data.toDetailsKey(useTenant().tenantId, cardId)
  useAllDetails()
  return data.getDetails(key).comments.filter((comment) => !comment.isDeleted).length
}

/** The description on one line, for the card on the board. */
export function useDescriptionText(cardId: string) {
  const key = data.toDetailsKey(useTenant().tenantId, cardId)
  useAllDetails()
  return toPlainText(data.getDetails(key).description)
}

/** Comments, description and activity of one card, and everything that changes them. */
export function useCard(boardId: string, cardId: string) {
  const { tenantId } = useTenant()
  const { cards, stages, updateCard } = useKanban(boardId)
  const { members, currentPerson } = usePeople()
  useAllDetails()
  const key = data.toDetailsKey(tenantId, cardId)
  const card = cards.find((item) => item.id === cardId)
  const who = currentPerson.name
  const findStep = (id: number) => data.getDetails(key).steps.find((step) => step.id === id)

  function update(changes: Partial<Pick<Card, 'title' | 'priority' | 'due' | 'labels' | 'assigneeIds' | 'reviewNote' | 'reviewBy'>>, action: string, result?: string) {
    updateCard(cardId, changes)
    data.addActivity(key, { who, action, result })
  }

  return {
    card,
    stage: stages.find((stage) => stage.id === card?.stageId),
    details: data.getDetails(key),
    /** The action and result are shown under Activity. */
    update,
    /** A line under Activity for something that does not change the card itself. */
    addNote: (action: string, result?: string) => data.addActivity(key, { who, action, result }),
    toggleAssignee(memberId: string) {
      if (!card) return
      const isAssigned = card.assigneeIds.includes(memberId)
      updateCard(cardId, {
        assigneeIds: isAssigned ? card.assigneeIds.filter((id) => id !== memberId) : [...card.assigneeIds, memberId],
      })
      const name = members.find((member) => member.id === memberId)?.name ?? ''
      data.addActivity(key, { who: name, action: isAssigned ? 'was unassigned' : 'was assigned' })
    },
    setDescription(description: RichContent) {
      if (isSameContent(description, data.getDetails(key).description)) return
      data.setDescription(key, description)
      data.addActivity(key, { who, action: 'changed the description' })
    },
    addStep(text: string) {
      data.addStep(key, text)
      data.addActivity(key, { who, action: 'added the step', result: text })
    },
    toggleStep(id: number) {
      const step = findStep(id)
      if (!step) return
      data.updateStep(key, id, { isDone: !step.isDone })
      data.addActivity(key, { who, action: step.isDone ? 'reopened the step' : 'completed the step', result: step.text })
    },
    renameStep(id: number, text: string) {
      data.updateStep(key, id, { text })
      data.addActivity(key, { who, action: 'edited the step', result: text })
    },
    deleteStep(id: number) {
      const step = findStep(id)
      data.deleteStep(key, id)
      data.addActivity(key, { who, action: 'deleted the step', result: step?.text })
    },
    async addComment(text: RichContent, replyTo?: number, image?: data.CommentImage) {
      const added = await data.addComment(key, text, replyTo, image)
      // Only when it was saved: a comment that failed must not be on the list.
      if (added) data.addActivity(key, { who, action: replyTo === undefined ? 'commented' : 'replied to a comment' })
    },
    editComment: (id: number, text: RichContent) => data.editComment(key, id, text),
    deleteComment: (id: number) => data.deleteComment(key, id),
    toggleLike: (id: number) => data.toggleLike(key, id, who),
    toggleReaction: (id: number, emoji: string) => data.toggleReaction(key, id, emoji, who),
  }
}
