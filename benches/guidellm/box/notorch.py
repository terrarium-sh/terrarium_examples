# GuideLLM's data loader needs these four names from PyTorch, which has no musl wheel.
# Not named "torch": transformers and datasets would believe PyTorch is installed.
# Rows are read in this process; run.sh's `samples` builds them before the benchmark.
from types import SimpleNamespace
from typing import Generic, TypeVar

T = TypeVar("T")


class IterableDataset(Generic[T]):
    pass


class DataLoader(Generic[T]):
    def __init__(self, dataset, collate_fn, **_):
        self.dataset = dataset
        self.collate_fn = collate_fn

    def __iter__(self):
        return (self.collate_fn([item]) for item in self.dataset)


class Generator:
    def manual_seed(self, seed):
        pass


utils = SimpleNamespace(data=SimpleNamespace(get_worker_info=lambda: None))
