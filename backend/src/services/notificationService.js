function buildNotificationPayload(notification) {
  return {
    interactionType: notification.interactionType,
    ownerId: notification.ownerId,
    actorId: notification.actorId,
    actorName: notification.actorName,
    mediaId: notification.mediaId,
    eventId: notification.eventId,
    eventName: notification.eventName,
    commentId: notification.commentId,
    body: notification.body,
    createdAt: new Date().toISOString()
  };
}

function createSocketNotificationService(io) {
  return {
    emitInteraction(notification) {
      if (!io || !notification.ownerId || notification.ownerId === notification.actorId) {
        return;
      }

      io.to(`user:${notification.ownerId}`).emit(
        "media:interaction",
        buildNotificationPayload(notification)
      );
    }
  };
}

function createNoopNotificationService() {
  return {
    emitInteraction() {}
  };
}

module.exports = {
  createSocketNotificationService,
  createNoopNotificationService,
  buildNotificationPayload
};
