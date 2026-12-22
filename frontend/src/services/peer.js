class PeerService {
    constructor() {
        this.peer = new RTCPeerConnection({
            iceServers: [{
                urls: [
                    'stun:stun.l.google.com:19302',
                    "stun:global.stun.twilio.com:3478",
                ],
            }]
        });
        this.pendingCandidates = []; // ← buffer for early candidates
    }

    initListeners(socket, targetUserId, onRemoteStream) {
        this.peer.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit("ice:candidate", {
                    to: targetUserId,
                    candidate: event.candidate,
                });
            }
        };

        this.peer.ontrack = (event) => {
            if (event.streams && event.streams[0]) {
                onRemoteStream(event.streams[0]);
            }
        };
    }

    async getAnswer(offer) {
        if (this.peer) {
            await this.peer.setRemoteDescription(new RTCSessionDescription(offer));
            const ans = await this.peer.createAnswer();
            await this.peer.setLocalDescription(new RTCSessionDescription(ans));

            // Flush any candidates that arrived before remote description was set
            for (const candidate of this.pendingCandidates) {
                await this.peer.addIceCandidate(new RTCIceCandidate(candidate));
            }
            this.pendingCandidates = [];

            return ans;
        }
    }

    async setRemoteDescription(ans) {
        if (this.peer) {
            await this.peer.setRemoteDescription(new RTCSessionDescription(ans));

            // Flush pending candidates on caller side too
            for (const candidate of this.pendingCandidates) {
                await this.peer.addIceCandidate(new RTCIceCandidate(candidate));
            }
            this.pendingCandidates = [];
        }
    }

    async getOffer() {
        if (this.peer) {
            if (this.peer.signalingState !== 'stable') {
                console.warn('Skipping getOffer — signalingState is:', this.peer.signalingState);
                return;
            }
            const offer = await this.peer.createOffer();
            await this.peer.setLocalDescription(new RTCSessionDescription(offer));
            return offer;
        }
    }

    async addIceCandidate(candidate) {
        if (this.peer && candidate) {
            // If remote description not set yet, buffer the candidate
            if (!this.peer.remoteDescription) {
                this.pendingCandidates.push(candidate);
                return;
            }
            await this.peer.addIceCandidate(new RTCIceCandidate(candidate));
        }
    }

    getVideoSender() {
        return this.peer.getSenders().find((s) => s.track && s.track.kind === "video");
    }

    getAudioSender() {
        return this.peer.getSenders().find((s) => s.track && s.track.kind === "audio");
    }

    async startScreenShare(withAudio = false, micTrack = null) {
        const videoSender = this.getVideoSender();
        if (!videoSender) throw new Error("No active video sender");

        const screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: withAudio,
        });

        await videoSender.replaceTrack(screenStream.getVideoTracks()[0]);

        // Mix shared audio + mic into one track and send it on the existing audio sender
        let audioShared = false;
        const screenAudio = screenStream.getAudioTracks()[0];
        const audioSender = this.getAudioSender();

        if (withAudio && screenAudio && audioSender) {
            this.audioCtx = new AudioContext();
            const dest = this.audioCtx.createMediaStreamDestination();

            this.audioCtx.createMediaStreamSource(new MediaStream([screenAudio])).connect(dest);
            if (micTrack) {
                this.audioCtx.createMediaStreamSource(new MediaStream([micTrack])).connect(dest);
            }

            await audioSender.replaceTrack(dest.stream.getAudioTracks()[0]);
            audioShared = true;
        }

        return { screenStream, audioShared };
    }

    async stopScreenShare(cameraTrack, micTrack) {
        const videoSender = this.getVideoSender();
        if (videoSender && cameraTrack) {
            await videoSender.replaceTrack(cameraTrack);
        }

        if (this.audioCtx) {
            const audioSender = this.getAudioSender();
            if (audioSender && micTrack) {
                await audioSender.replaceTrack(micTrack);
            }
            await this.audioCtx.close();
            this.audioCtx = null;
        }
    }

    reset() {
        if (this.audioCtx) { this.audioCtx.close(); this.audioCtx = null; }
        this.peer.close();
        this.peer = new RTCPeerConnection({
            iceServers: [{
                urls: [
                    'stun:stun.l.google.com:19302',
                    "stun:global.stun.twilio.com:3478",
                ],
            }]
        });
        this.pendingCandidates = [];
    }
}

export default new PeerService();