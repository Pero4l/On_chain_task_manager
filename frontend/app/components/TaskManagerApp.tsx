"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { 
  Plus, 
  CheckCircle, 
  Circle, 
  Trash2, 
  Edit3, 
  Clock, 
  AlertCircle, 
  Search, 
  Filter, 
  Wallet,
  LogOut,
  RefreshCw,
  X,
  Check
} from "lucide-react";

// Task structure from Smart Contract
interface Task {
  id: number;
  title: string;
  description: string;
  completed: boolean;
  owner: string;
  deadline: number;
  priority: number; // 0 = LOW, 1 = MEDIUM, 2 = HIGH
}

const PRIORITY_LABELS = ["LOW", "MEDIUM", "HIGH"];
const SEPOLIA_CHAIN_ID = "0xaa36a7"; // 11155111 in hex

export default function TaskManagerApp() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
  const [account, setAccount] = useState<string>("");
  const [balance, setBalance] = useState<string>("0");
  const [networkOk, setNetworkOk] = useState<boolean>(true);
  
  // Tasks State
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [txPending, setTxPending] = useState<boolean>(false);
  const [txHash, setTxHash] = useState<string>("");

  // Toast / Status Message State
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  // Form State for creating task
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [newPriority, setNewPriority] = useState<number>(0); // 0 = LOW

  // Edit Form State
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editPriority, setEditPriority] = useState<number>(0);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed">("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | "low" | "medium" | "high">("all");

  const contractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "";
  const contractAbiString = process.env.NEXT_PUBLIC_CONTRACT_ABI || "[]";

  // Trigger Toast Alert
  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  };

  // Initialize Provider / Check wallet
  useEffect(() => {
    if (typeof window !== "undefined" && (window as any).ethereum) {
      const browserProvider = new ethers.BrowserProvider((window as any).ethereum);
      setProvider(browserProvider);

      // Listen for account/network changes
      (window as any).ethereum.on("accountsChanged", (accounts: string[]) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          showToast("Account changed!", "info");
        } else {
          setAccount("");
          setTasks([]);
        }
      });

      (window as any).ethereum.on("chainChanged", () => {
        window.location.reload();
      });
    }
  }, []);

  // Fetch data when signer/account changes
  useEffect(() => {
    if (provider && account) {
      checkNetworkAndFetch();
    }
  }, [provider, account]);

  // Check network and fetch tasks
  const checkNetworkAndFetch = async () => {
    if (!provider || !account) return;
    setLoading(true);
    try {
      const network = await provider.getNetwork();
      const chainIdHex = "0x" + network.chainId.toString(16);
      
      if (chainIdHex !== SEPOLIA_CHAIN_ID) {
        setNetworkOk(false);
        showToast("Please switch network to Sepolia Testnet!", "error");
        setLoading(false);
        return;
      }

      setNetworkOk(true);
      const userSigner = await provider.getSigner();
      setSigner(userSigner);

      // Get account balance
      const rawBalance = await provider.getBalance(account);
      setBalance(Number(ethers.formatEther(rawBalance)).toFixed(4));

      await fetchTasks(userSigner);
    } catch (error: any) {
      console.error(error);
      showToast("Error checking network/fetching balance", "error");
    } finally {
      setLoading(false);
    }
  };

  // Fetch tasks from Contract
  const fetchTasks = async (activeSigner: ethers.JsonRpcSigner) => {
    if (!contractAddress || contractAbiString === "[]") {
      showToast("Contract address or ABI not configured in env", "error");
      return;
    }

    try {
      const abi = JSON.parse(contractAbiString);
      const contract = new ethers.Contract(contractAddress, abi, activeSigner);
      
      // Get all tasks
      const rawTasks = await contract.getAllTasks();
      const formattedTasks: Task[] = rawTasks.map((t: any) => ({
        id: Number(t.id),
        title: t.title,
        description: t.description,
        completed: t.completed,
        owner: t.owner,
        deadline: Number(t.deadline),
        priority: Number(t.priority)
      }));

      // Get total tasks created count
      const totalCreated = await contract.getTotalTasks();
      setTotalCount(Number(totalCreated));

      setTasks(formattedTasks);
    } catch (error: any) {
      console.error(error);
      showToast("Failed to load tasks from Sepolia contract", "error");
    }
  };

  // Connect Wallet
  const connectWallet = async () => {
    if (typeof window === "undefined" || !(window as any).ethereum) {
      showToast("MetaMask is not installed. Please install it to use this app.", "error");
      return;
    }

    try {
      setLoading(true);
      const accounts = await (window as any).ethereum.request({
        method: "eth_requestAccounts",
      });
      setAccount(accounts[0]);
      showToast("Wallet connected!", "success");
    } catch (error: any) {
      console.error(error);
      showToast("Wallet connection cancelled", "error");
    } finally {
      setLoading(false);
    }
  };

  // Disconnect Wallet (simulated for UI)
  const disconnectWallet = () => {
    setAccount("");
    setSigner(null);
    setTasks([]);
    setBalance("0");
    showToast("Wallet disconnected", "info");
  };

  // Switch to Sepolia network
  const switchToSepolia = async () => {
    if (typeof window === "undefined" || !(window as any).ethereum) return;
    try {
      await (window as any).ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: SEPOLIA_CHAIN_ID }],
      });
    } catch (switchError: any) {
      // Chain not added to Metamask
      if (switchError.code === 4902) {
        try {
          await (window as any).ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: SEPOLIA_CHAIN_ID,
                chainName: "Sepolia Test Network",
                rpcUrls: ["https://sepolia.infura.io/v3/"],
                nativeCurrency: {
                  name: "Sepolia Ether",
                  symbol: "ETH",
                  decimals: 18,
                },
                blockExplorerUrls: ["https://sepolia.etherscan.io"],
              },
            ],
          });
        } catch (addError) {
          console.error(addError);
          showToast("Failed to add Sepolia network", "error");
        }
      } else {
        console.error(switchError);
        showToast("Failed to switch to Sepolia network", "error");
      }
    }
  };

  // Create Task
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast("Title is required", "error");
      return;
    }
    if (!signer) {
      showToast("Wallet is not connected", "error");
      return;
    }

    try {
      setTxPending(true);
      const abi = JSON.parse(contractAbiString);
      const contract = new ethers.Contract(contractAddress, abi, signer);

      // Convert date string to unix timestamp
      const deadlineTimestamp = newDeadline 
        ? Math.floor(new Date(newDeadline).getTime() / 1000) 
        : 0;

      const tx = await contract.createTask(
        newTitle,
        newDescription,
        deadlineTimestamp,
        newPriority
      );

      setTxHash(tx.hash);
      showToast("Creation transaction submitted to Sepolia...", "info");

      await tx.wait();
      showToast("Task created successfully on Sepolia!", "success");
      
      // Reset form
      setNewTitle("");
      setNewDescription("");
      setNewDeadline("");
      setNewPriority(0);

      // Refresh task list
      await fetchTasks(signer);
    } catch (error: any) {
      console.error(error);
      showToast(error.reason || error.message || "Failed to create task", "error");
    } finally {
      setTxPending(false);
      setTxHash("");
    }
  };

  // Toggle Completion Status
  const handleToggleStatus = async (taskId: number) => {
    if (!signer) return;
    try {
      setTxPending(true);
      const abi = JSON.parse(contractAbiString);
      const contract = new ethers.Contract(contractAddress, abi, signer);

      const tx = await contract.toggleCompletionStatus(taskId);
      setTxHash(tx.hash);
      showToast("Toggling task status...", "info");

      await tx.wait();
      showToast("Task status updated!", "success");

      await fetchTasks(signer);
    } catch (error: any) {
      console.error(error);
      showToast(error.reason || error.message || "Failed to update status", "error");
    } finally {
      setTxPending(false);
      setTxHash("");
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId: number) => {
    if (!signer) return;
    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
      setTxPending(true);
      const abi = JSON.parse(contractAbiString);
      const contract = new ethers.Contract(contractAddress, abi, signer);

      const tx = await contract.deleteTask(taskId);
      setTxHash(tx.hash);
      showToast("Deleting task from Sepolia storage...", "info");

      await tx.wait();
      showToast("Task deleted successfully!", "success");

      await fetchTasks(signer);
    } catch (error: any) {
      console.error(error);
      showToast(error.reason || error.message || "Failed to delete task", "error");
    } finally {
      setTxPending(false);
      setTxHash("");
    }
  };

  // Open Edit Mode
  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description);
    setEditPriority(task.priority);
    if (task.deadline > 0) {
      // format unix to local datetime-local value (YYYY-MM-DDTHH:MM)
      const date = new Date(task.deadline * 1000);
      const localStr = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setEditDeadline(localStr);
    } else {
      setEditDeadline("");
    }
  };

  // Update Task
  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !signer) return;
    if (!editTitle.trim()) {
      showToast("Title is required", "error");
      return;
    }

    try {
      setTxPending(true);
      const abi = JSON.parse(contractAbiString);
      const contract = new ethers.Contract(contractAddress, abi, signer);

      const deadlineTimestamp = editDeadline 
        ? Math.floor(new Date(editDeadline).getTime() / 1000) 
        : 0;

      const tx = await contract.updateTask(
        editingTask.id,
        editTitle,
        editDescription,
        deadlineTimestamp,
        editPriority
      );

      setTxHash(tx.hash);
      showToast("Updating task details on Sepolia...", "info");

      await tx.wait();
      showToast("Task updated successfully!", "success");

      setEditingTask(null);
      await fetchTasks(signer);
    } catch (error: any) {
      console.error(error);
      showToast(error.reason || error.message || "Failed to update task", "error");
    } finally {
      setTxPending(false);
      setTxHash("");
    }
  };

  // Filters calculation
  const filteredTasks = tasks.filter(task => {
    // Search query match
    const matchesSearch = 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description.toLowerCase().includes(searchQuery.toLowerCase());

    // Status filter match
    const matchesStatus = 
      statusFilter === "all" ||
      (statusFilter === "completed" && task.completed) ||
      (statusFilter === "pending" && !task.completed);

    // Priority filter match
    const matchesPriority = 
      priorityFilter === "all" ||
      (priorityFilter === "low" && task.priority === 0) ||
      (priorityFilter === "medium" && task.priority === 1) ||
      (priorityFilter === "high" && task.priority === 2);

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Render Time Remaining / Deadline
  const renderDeadlineInfo = (timestamp: number) => {
    if (timestamp === 0) return { label: "No Deadline", status: "none" };

    const now = Math.floor(Date.now() / 1000);
    const diff = timestamp - now;
    const dateStr = new Date(timestamp * 1000).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    if (diff < 0) {
      return { label: `Overdue (${dateStr})`, status: "overdue" };
    }

    const hours = Math.floor(diff / 3600);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return { label: `Due in ${days}d (${dateStr})`, status: "pending" };
    } else if (hours > 0) {
      return { label: `Due in ${hours}h (${dateStr})`, status: "warning" };
    } else {
      return { label: `Due in < 1h (${dateStr})`, status: "critical" };
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col font-sans relative overflow-x-hidden">
      
      {/* Background Orbs */}
      <div className="absolute top-[-10%] right-[-5%] w-[40rem] h-[40rem] rounded-full bg-blue-900/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[40rem] h-[40rem] rounded-full bg-indigo-900/10 blur-[120px] pointer-events-none" />

      {/* Header / Navbar */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-slate-950/80 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-blue-500 flex items-center justify-center font-bold text-xl text-white shadow-lg shadow-indigo-500/20">
            T
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-blue-400 bg-clip-text text-transparent">TaskER</h1>
            <p className="text-xs text-slate-500">Decentralized task planner</p>
          </div>
        </div>

        {/* Account Details / Connect */}
        <div className="flex items-center gap-4">
          {account ? (
            <div className="flex items-center gap-3 bg-slate-900/80 border border-slate-800 rounded-full pl-4 pr-1 py-1">
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-indigo-400">{balance} SEP ETH</span>
                <span className="text-[10px] text-slate-500">
                  {account.slice(0, 6)}...{account.slice(-4)}
                </span>
              </div>
              <button 
                onClick={disconnectWallet}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-rose-950/50 hover:text-rose-400 flex items-center justify-center transition-colors text-slate-400"
                title="Disconnect Wallet"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={connectWallet}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 font-semibold text-sm shadow-lg shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50"
            >
              <Wallet size={16} />
              Connect Wallet
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 flex flex-col gap-8 z-10">
        
        {/* Network Error Alert */}
        {!networkOk && account && (
          <div className="bg-rose-950/30 border border-rose-800 text-rose-300 px-6 py-4 rounded-2xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle size={20} className="text-rose-400 flex-shrink-0" />
              <div>
                <p className="font-semibold text-sm">Wrong Network Connected</p>
                <p className="text-xs text-rose-400/80">To interact with the smart contract, you must connect to the Ethereum Sepolia Testnet.</p>
              </div>
            </div>
            <button
              onClick={switchToSepolia}
              className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-semibold text-xs border border-rose-700/50 transition-colors whitespace-nowrap"
            >
              Switch to Sepolia
            </button>
          </div>
        )}

        {/* Not Connected State */}
        {!account ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto gap-6">
            <div className="w-20 h-20 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center text-indigo-500 shadow-xl">
              <Wallet size={36} />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-bold text-slate-100">Connect to TaskER</h2>
              <p className="text-sm text-slate-400">
                Please connect your Web3 wallet (e.g. MetaMask) to create, manage, and verify tasks secure on-chain.
              </p>
            </div>
            <button
              onClick={connectWallet}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all active:scale-95"
            >
              <Wallet size={18} />
              Connect Web3 Wallet
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Left Column: Create Task Form & Stats */}
            <div className="flex flex-col gap-6 lg:col-span-1">
              
              {/* Form Card */}
              <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 flex flex-col gap-5 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-indigo-500 via-blue-500 to-indigo-500" />
                <h3 className="font-bold text-lg text-slate-100 flex items-center gap-2">
                  <Plus size={18} className="text-indigo-400" />
                  Create Task
                </h3>

                <form onSubmit={handleCreateTask} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">Title *</label>
                    <input
                      type="text"
                      placeholder="e.g. Smart Contract Audit"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-4 py-3 text-sm transition-colors text-slate-100 placeholder-slate-600"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">Description</label>
                    <textarea
                      placeholder="Detail task requirements..."
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-4 py-3 text-sm min-h-[90px] max-h-[180px] transition-colors text-slate-100 placeholder-slate-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-400">Priority</label>
                      <select
                        value={newPriority}
                        onChange={(e) => setNewPriority(Number(e.target.value))}
                        className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-3 text-sm transition-colors text-slate-100 appearance-none"
                      >
                        <option value={0}>LOW</option>
                        <option value={1}>MEDIUM</option>
                        <option value={2}>HIGH</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-400">Deadline</label>
                      <input
                        type="datetime-local"
                        value={newDeadline}
                        onChange={(e) => setNewDeadline(e.target.value)}
                        className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-2.5 text-sm transition-colors text-slate-100"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={txPending || !networkOk}
                    className="w-full mt-2 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 font-bold text-sm shadow-md shadow-indigo-600/10 active:scale-98 transition-all disabled:opacity-50"
                  >
                    {txPending ? (
                      <RefreshCw className="animate-spin" size={16} />
                    ) : (
                      <Plus size={16} />
                    )}
                    Deploy Task On-chain
                  </button>
                </form>
              </div>

              {/* Stats Card */}
              <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 grid grid-cols-3 gap-4 text-center">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">My Active</span>
                  <span className="text-2xl font-black text-slate-100">
                    {tasks.filter(t => !t.completed).length}
                  </span>
                </div>
                <div className="flex flex-col gap-1 border-x border-slate-800">
                  <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">My Done</span>
                  <span className="text-2xl font-black text-emerald-400">
                    {tasks.filter(t => t.completed).length}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Total Ever</span>
                  <span className="text-2xl font-black text-indigo-400">{totalCount}</span>
                </div>
              </div>

            </div>

            {/* Right Column: Task List, Search & Filter */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              
              {/* Search, Filter and Actions Toolbar */}
              <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
                
                {/* Search query */}
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    type="text"
                    placeholder="Search task by title..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-600 transition-colors"
                  />
                </div>

                {/* Filters */}
                <div className="flex items-center gap-3 overflow-x-auto pb-1 md:pb-0">
                  {/* Status Filter */}
                  <div className="flex items-center gap-1 bg-slate-950/80 border border-slate-800 rounded-xl p-1">
                    <button
                      onClick={() => setStatusFilter("all")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        statusFilter === "all" 
                          ? "bg-indigo-600 text-white" 
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => setStatusFilter("pending")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        statusFilter === "pending" 
                          ? "bg-indigo-600 text-white" 
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Active
                    </button>
                    <button
                      onClick={() => setStatusFilter("completed")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        statusFilter === "completed" 
                          ? "bg-indigo-600 text-white" 
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Done
                    </button>
                  </div>

                  {/* Priority Filter */}
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as any)}
                    className="bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-slate-400 focus:border-indigo-500 focus:outline-none transition-colors"
                  >
                    <option value="all">All Priority</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>

                  <button
                    onClick={() => checkNetworkAndFetch()}
                    disabled={loading}
                    className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-50"
                    title="Refresh List"
                  >
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                  </button>
                </div>
              </div>

              {/* Task Listing */}
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <div className="w-8 h-8 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                  <p className="text-sm text-slate-500">Querying Sepolia blockchain...</p>
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="bg-slate-900/20 border border-slate-800/50 rounded-3xl p-12 text-center flex flex-col items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600">
                    <Filter size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="font-bold text-slate-300">No tasks found</h4>
                    <p className="text-xs text-slate-500 max-w-xs">
                      {tasks.length === 0 
                        ? "You haven't created any tasks on this wallet yet. Use the panel on the left to start."
                        : "No tasks match your current filter settings. Try relaxing your filters."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {filteredTasks.map((task) => {
                    const deadlineInfo = renderDeadlineInfo(task.deadline);
                    
                    // Priority Badge styles
                    let priorityBadgeClass = "bg-blue-950/40 text-blue-400 border-blue-900/50";
                    if (task.priority === 1) {
                      priorityBadgeClass = "bg-amber-950/40 text-amber-400 border-amber-900/50";
                    } else if (task.priority === 2) {
                      priorityBadgeClass = "bg-rose-950/40 text-rose-400 border-rose-900/50";
                    }

                    // Deadline Badge styles
                    let deadlineClass = "text-slate-500";
                    let clockClass = "text-slate-500";
                    if (deadlineInfo.status === "overdue") {
                      deadlineClass = "text-rose-400 font-semibold bg-rose-950/20 border border-rose-900/30 px-2 py-0.5 rounded-lg";
                      clockClass = "text-rose-400";
                    } else if (deadlineInfo.status === "critical") {
                      deadlineClass = "text-red-400 font-semibold bg-red-950/20 border border-red-900/30 px-2 py-0.5 rounded-lg animate-pulse";
                      clockClass = "text-red-400";
                    } else if (deadlineInfo.status === "warning") {
                      deadlineClass = "text-amber-400";
                      clockClass = "text-amber-400";
                    }

                    return (
                      <div
                        key={task.id}
                        className={`bg-slate-900/40 border transition-all rounded-2xl p-5 flex items-start gap-4 shadow-md group ${
                          task.completed 
                            ? "border-slate-800 opacity-60 hover:opacity-80" 
                            : "border-slate-800 hover:border-slate-700 hover:bg-slate-900/60"
                        }`}
                      >
                        {/* Completion toggle checkbox */}
                        <button
                          onClick={() => handleToggleStatus(task.id)}
                          disabled={txPending}
                          className={`flex-shrink-0 mt-0.5 rounded-lg transition-transform active:scale-90 ${
                            task.completed ? "text-emerald-500" : "text-slate-600 hover:text-slate-400"
                          }`}
                        >
                          {task.completed ? (
                            <CheckCircle size={22} className="fill-emerald-500/10" />
                          ) : (
                            <Circle size={22} />
                          )}
                        </button>

                        {/* Content */}
                        <div className="flex-1 flex flex-col gap-2 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className={`font-bold text-base truncate ${task.completed ? "line-through text-slate-500" : "text-slate-200"}`}>
                              {task.title}
                            </h4>
                            
                            {/* Priority badge */}
                            <span className={`text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-md border ${priorityBadgeClass}`}>
                              {PRIORITY_LABELS[task.priority]}
                            </span>
                          </div>

                          {task.description && (
                            <p className={`text-sm leading-relaxed ${task.completed ? "text-slate-600" : "text-slate-400"}`}>
                              {task.description}
                            </p>
                          )}

                          {/* Task footer metadata */}
                          <div className="flex items-center gap-4 text-xs mt-1 flex-wrap">
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <span className="font-semibold text-[10px] uppercase bg-slate-950 px-1.5 py-0.5 rounded text-slate-600">ID: {task.id}</span>
                            </div>

                            {/* Deadline info */}
                            <div className="flex items-center gap-1.5">
                              <Clock size={12} className={clockClass} />
                              <span className={deadlineClass}>{deadlineInfo.label}</span>
                            </div>
                          </div>
                        </div>

                        {/* Task Actions */}
                        {!task.completed && (
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => openEditModal(task)}
                              className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-indigo-400 transition-colors"
                              title="Edit Task"
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              onClick={() => handleDeleteTask(task.id)}
                              className="p-2 rounded-lg text-slate-400 hover:bg-rose-950/40 hover:text-rose-400 transition-colors"
                              title="Delete Task"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                        {task.completed && (
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => handleDeleteTask(task.id)}
                              className="p-2 rounded-lg text-slate-400 hover:bg-rose-950/40 hover:text-rose-400 transition-colors"
                              title="Delete Task"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}

                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          </div>
        )}
      </main>

      {/* Transaction Pending Banner */}
      {txPending && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm bg-slate-900 border border-slate-800 shadow-2xl rounded-2xl p-4 flex flex-col gap-3 animate-slide-up">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin flex-shrink-0" />
            <div>
              <p className="font-bold text-sm">Transaction Pending</p>
              <p className="text-xs text-slate-500">Awaiting block confirmation on Sepolia network...</p>
            </div>
          </div>
          {txHash && (
            <a
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-indigo-400 hover:underline flex items-center gap-1"
            >
              View on Etherscan Sepolia
            </a>
          )}
        </div>
      )}

      {/* Toast Alert */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 max-w-sm border shadow-2xl rounded-2xl p-4 flex items-start gap-3 animate-slide-up ${
          toast.type === "success" 
            ? "bg-emerald-950/90 border-emerald-800 text-emerald-300"
            : toast.type === "error"
            ? "bg-rose-950/90 border-rose-800 text-rose-300"
            : "bg-slate-900/90 border-slate-800 text-slate-300"
        }`}>
          {toast.type === "success" ? (
            <div className="w-5 h-5 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 flex-shrink-0 mt-0.5">
              <Check size={12} />
            </div>
          ) : toast.type === "error" ? (
            <div className="w-5 h-5 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-400 flex-shrink-0 mt-0.5">
              <AlertCircle size={12} />
            </div>
          ) : (
            <div className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 flex-shrink-0 mt-0.5">
              <AlertCircle size={12} />
            </div>
          )}
          <div className="flex-1 text-xs font-semibold leading-relaxed">
            {toast.message}
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 flex flex-col gap-5 shadow-2xl relative">
            <button
              onClick={() => setEditingTask(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors"
            >
              <X size={16} />
            </button>

            <h3 className="font-bold text-lg text-slate-100 flex items-center gap-2">
              <Edit3 size={18} className="text-indigo-400" />
              Edit Task details
            </h3>

            <form onSubmit={handleUpdateTask} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Audit Smart Contract"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-4 py-3 text-sm transition-colors text-slate-100"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Description</label>
                <textarea
                  placeholder="Detail task requirements..."
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-4 py-3 text-sm min-h-[90px] max-h-[180px] transition-colors text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(Number(e.target.value))}
                    className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-3 text-sm transition-colors text-slate-100"
                  >
                    <option value={0}>LOW</option>
                    <option value={1}>MEDIUM</option>
                    <option value={2}>HIGH</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Deadline</label>
                  <input
                    type="datetime-local"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-2.5 text-sm transition-colors text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="flex-1 px-4 py-3 rounded-xl border border-slate-800 hover:bg-slate-800 font-bold text-sm text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={txPending}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm text-white shadow-md active:scale-98 transition-all disabled:opacity-50"
                >
                  {txPending ? (
                    <RefreshCw className="animate-spin" size={16} />
                  ) : (
                    <Check size={16} />
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full mt-auto py-6 text-center text-xs text-slate-600 border-t border-slate-900 bg-slate-950/50">
        <p>© 2026 TaskER. Powered by Ethereum & Sepolia. Verified Contract: {contractAddress.slice(0, 10)}...</p>
      </footer>
    </div>
  );
}
