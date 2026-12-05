package br.com.livinapainel;

import android.service.notification.NotificationListenerService;

/**
 * Empty listener. Android only lets an app read what is playing (Spotify, YouTube, rádio...)
 * when the user enables it under "Acesso a notificações"; this service is that switch.
 */
public class MediaListenerService extends NotificationListenerService {}
