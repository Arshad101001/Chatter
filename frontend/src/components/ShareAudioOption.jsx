import React from 'react'

function ShareAudioOption({ onClose, onChoose }) {
    return (
        <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                className="flex justify-center items-center w-full max-w-md gap-2 rounded-2xl bg-[#0F141D] border border-white/10 shadow-2xl p-6 max-sm:flex-col max-sm:w-2/3"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={() => onChoose(false)}
                    className="flex w-1/2 p-5 items-center justify-center rounded-full bg-[#1A2440] text-white text-lg transition hover:bg-[#243055] max-sm:w-full max-sm:text-[16px]"
                >
                    Don't share audio
                </button>
                <button
                    type="button"
                    onClick={() => onChoose(true)}
                    className="flex w-1/2 p-5 items-center justify-center rounded-full bg-blue-600 text-white text-lg transition hover:bg-blue-700 max-sm:w-full max-sm:text-[16px]"
                >
                    Share audio
                </button>
            </div>
        </div>
    );
}

export default ShareAudioOption;