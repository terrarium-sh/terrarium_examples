# GuideLLM Benchmarks

Run GuideLLM 0.9.0 against an OpenAI-compatible endpoint at 32k/64k prompt
contexts, with 2/4/8 concurrent streams, 16 requests each and 128 output tokens.
There is no warmup: slow first requests count too.
GuideLLM uses synthetic GPT-2 tokens; the summary shows TTFT, ITL, throughput and requests/s.

1. **From scratch:** `git clone --depth 1 https://github.com/terrarium-sh/terrarium_examples.git && cd terrarium_examples/benches/guidellm && cp .env.example .env && ${EDITOR:-vi} bench.yaml .env && terra setup`.
   Already have the repo? `cp .env.example .env && ${EDITOR:-vi} bench.yaml .env && terra setup`.
   Set OPENAI_BASE_URL and OPENAI_MODEL in bench.yaml and OPENAI_API_KEY in
   .env (empty if not required), and add the endpoint host to `workload.network.allow`. Setup
   alone reaches Alpine, PyPI and Hugging Face and caches GPT-2; the running
   benchmark reaches only the endpoint.
2. `terra guidellm` attaches. Run `sh /opt/bench/all.sh`, `32k.sh`, or `64k.sh`.
   From the host: `terra guidellm exec -- sh /opt/bench/all.sh`.
3. Streams, request count and output length are `GUIDELLM_*` in bench.yaml; extra GuideLLM flags pass through the scripts.
   Every stream count sends the same prompts, so a server with prefix caching flatters the later ones.

Default backend: OpenCode Go (https://opencode.ai/inference/go/openai,
hy4-flash). `workload.network.allow` includes opencode.ai:443.
`all.sh` runs 32k then 64k with a cooldown; results are summarized at the end.
The key is readable inside the box; use a spend-limited one.
4. Done? `terra guidellm rm` deletes the box, its disk and volumes; add `--force` if it is running.
