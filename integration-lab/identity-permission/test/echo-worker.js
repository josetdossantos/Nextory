let input = "";
for await (const chunk of process.stdin) input += chunk.toString();
const value = JSON.parse(input);
process.stdout.write(JSON.stringify({ accepted: true, requestId: value.request?.id ?? null }));
