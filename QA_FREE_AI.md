# Local AI (experimental, no metered inference)

The QA Studio voice panel now contains optional on-device inference, not links to another editor. Inference occurs in a disposable Web Worker, only after an explicit click. No provider API key, paid endpoint, or user content upload is part of this module. Public model weights and version-pinned libraries are downloaded from CDNs/Hugging Face. Network access, browser storage and adequate RAM are required on first use; subsequent caching is not guaranteed. The current QA Studio editor/download entitlement remains unchanged.

| Feature | Model | License / source | Scope |
|---|---|---|---|
| Neural narration | Kokoro 82M v1.0 ONNX, kokoro-js 1.2.1 | Apache-2.0: https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX ; https://github.com/hexgrad/kokoro | English US/UK, ten neutral-labelled voices, WAV preview and timeline; speed and pauses, not true emotion conditioning |
| Translation | Xenova/opus-mt-cs-en and Xenova/opus-mt-en-cs | Apache-2.0 base models: https://huggingface.co/Helsinki-NLP/opus-mt-cs-en ; https://huggingface.co/Helsinki-NLP/opus-mt-en-cs | Czech and English, 1500 characters split into sections |
| Speech transcription | Xenova/whisper-tiny | Apache-2.0 ONNX conversion: https://huggingface.co/Xenova/whisper-tiny ; original MIT: https://github.com/openai/whisper | Multilingual recording, up to 60 seconds |
| Runtime | Transformers.js 3.5.1 | Apache-2.0: https://github.com/huggingface/transformers.js | WASM CPU |

Source and dependency license notices remain with their upstream packages. No model files are redistributed in this repository. No promise of zero network traffic or unlimited hardware capacity. No paid inference or payment configuration changed.

Verification: static syntax, bounded-input and PCM assembly unit tests, isolated browser mount test. Real model download/inference and acoustic quality on the user's actual phone are not yet verified. Local AI video, image generation, lip-sync and generative music are not provided by these three models. Do not mark those features available or unlimited until real inference and commercial licensing have been validated.

## Image tools (freeai8)
- MODNet portrait matting, Apache-2.0: https://huggingface.co/Xenova/modnet . Human portraits, input processed at max 1024 px; PNG alpha retained. Not promised for general animals and objects.
- Swin2SR 2× restoration/upscale, Apache-2.0: https://huggingface.co/Xenova/swin2SR-classical-sr-x2-64 . Input limited to 256×256 px on the initial mobile implementation. Actual output 2×; not 4K. The model downloads and executes in a worker. Actual inference and quality are unverified on devices.
- Not integrated: MusicGen weights are CC-BY-NC-4.0, unsuitable for the intended commercial use. Supertonic 3 is a candidate for Czech and other languages (OpenRAIL-M); not integrated or validated. Video/image generation and lip-sync require a separately verified runtime, suitable hardware and model license. No third-party paid API enabled.
