import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/**
 * Deletes rows between tests. Foreign-key-safe order avoids relying on cascade
 * behavior while keeping each test isolated and deterministic.
 */
export async function resetDatabase(): Promise<void> {
  await prisma.adminLog.deleteMany();
  await prisma.contentReport.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.userPushToken.deleteMany();
  await prisma.messageReadReceipt.deleteMany();
  await prisma.messageAttachment.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationMember.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.articleSubmission.deleteMany();
  await prisma.articleBookmark.deleteMany();
  await prisma.articleComment.deleteMany();
  await prisma.articleVote.deleteMany();
  await prisma.articleView.deleteMany();
  await prisma.articleTagAssignment.deleteMany();
  await prisma.articleCategoryAssignment.deleteMany();
  await prisma.article.deleteMany();
  await prisma.articleTag.deleteMany();
  await prisma.articleCategory.deleteMany();
  await prisma.articleSource.deleteMany();
  await prisma.communityInvitation.deleteMany();
  await prisma.communityModerationLog.deleteMany();
  await prisma.challengeProof.deleteMany();
  await prisma.userChallengeCompletion.deleteMany();
  await prisma.pointTransaction.deleteMany();
  await prisma.userBadge.deleteMany();
  await prisma.badge.deleteMany();
  await prisma.userPoints.deleteMany();
  await prisma.userStreak.deleteMany();
  await prisma.dailyChallenge.deleteMany();
  await prisma.challengeTemplate.deleteMany();
  await prisma.challengeCategory.deleteMany();
  await prisma.communityPostComment.deleteMany();
  await prisma.communityPostVote.deleteMany();
  await prisma.communityPostAttachment.deleteMany();
  await prisma.communityPost.deleteMany();
  await prisma.communityMember.deleteMany();
  await prisma.community.deleteMany();
  await prisma.userFriend.deleteMany();
  await prisma.friendRequest.deleteMany();
  await prisma.userBlock.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.passwordResetCode.deleteMany();
  await prisma.userSession.deleteMany();
  await prisma.userSettings.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
}
