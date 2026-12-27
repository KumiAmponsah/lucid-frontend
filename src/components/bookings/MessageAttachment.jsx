// A photo or voice message inside a conversation. Its private link lasts one hour.
import React from 'react';
import VoiceNotePlayer from './VoiceNotePlayer.jsx';

export default function MessageAttachment({ attachment, outgoing = false }) {
  if (!attachment) return null;
  if (!attachment.url) return <p className="text-sm italic">This file could not be loaded. Refresh the page to try again.</p>;
  if (attachment.type?.startsWith('audio/')) return <VoiceNotePlayer src={attachment.url} seconds={attachment.seconds} outgoing={outgoing} />;
  return <a href={attachment.url} target="_blank" rel="noopener noreferrer" aria-label="Open the photo at full size" className="block">
    <img src={attachment.url} alt="Sent in this conversation" className="max-h-72 w-auto max-w-full rounded-xl object-contain" />
  </a>;
}
