import type { KieClient, KieTaskInfo } from '../src/ai/kie/kie.client';

/** A controllable kie.ai: tasks stay pending until the test says how they end. */
export function fakeKie() {
  let n = 0;
  const tasks = new Map<
    string,
    { model: string; input: Record<string, unknown>; info: KieTaskInfo }
  >();
  const created: Array<{
    model: string;
    input: Record<string, unknown>;
    callBackUrl: string | null;
  }> = [];
  const client: KieClient & {
    created: typeof created;
    tasks: typeof tasks;
    succeed(taskId: string, urls?: string[]): void;
    fail(taskId: string, failCode: string, failMsg: string): void;
    downloads: string[];
  } = {
    mock: false,
    created,
    tasks,
    downloads: [],
    async createTask(model, input, callBackUrl) {
      const taskId = `task-${++n}`;
      created.push({ model, input, callBackUrl });
      tasks.set(taskId, {
        model,
        input,
        info: {
          taskId,
          state: 'pending',
          resultUrls: [],
          result: {},
          failCode: null,
          failMsg: null,
        },
      });
      return taskId;
    },
    async getTask(taskId) {
      const task = tasks.get(taskId);
      if (!task) throw new Error(`unknown task ${taskId}`);
      return task.info;
    },
    async download(url) {
      client.downloads.push(url);
      const { MockKieClient } = await import('../src/ai/kie/kie.client');
      return new MockKieClient().download(url);
    },
    succeed(taskId, urls = [`https://tempfile.kie.test/${taskId}.png`]) {
      const task = tasks.get(taskId)!;
      task.info = {
        ...task.info,
        state: 'success',
        resultUrls: urls,
        result: { resultUrls: urls },
      };
    },
    fail(taskId, failCode, failMsg) {
      const task = tasks.get(taskId)!;
      task.info = { ...task.info, state: 'fail', failCode, failMsg };
    },
  };
  return client;
}
