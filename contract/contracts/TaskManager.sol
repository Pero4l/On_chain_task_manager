// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

contract TaskManager {
    enum Priority { LOW, MEDIUM, HIGH }

    struct Task {
        uint256 id;
        string title;
        string description;
        bool completed;
        address owner;
        uint256 deadline;
        Priority priority;
    }

    uint256 private _nextTaskId = 1;
    uint256 private _totalTasksCreated = 0;
    
    
    mapping(uint256 => Task) public tasks;

    
    event TaskCreated(uint256 indexed taskId, string title);
    event TaskUpdated(uint256 indexed taskId);
    event TaskDeleted(uint256 indexed taskId);
    event TaskStatusChanged(uint256 indexed taskId, bool completed);

    modifier taskExists(uint256 taskId) {
        require(tasks[taskId].owner != address(0), "Task does not exist");
        _;
    }

    modifier onlyOwner(uint256 taskId) {
        require(tasks[taskId].owner == msg.sender, "Not task owner");
        _;
    }


    function createTask(
        string calldata title,
        string calldata description,
        uint256 deadline,
        Priority priority
    ) external returns (uint256) {
        require(bytes(title).length > 0, "Title cannot be empty");

        uint256 taskId = _nextTaskId;
        _nextTaskId++;
        _totalTasksCreated++;

        tasks[taskId] = Task({
            id: taskId,
            title: title,
            description: description,
            completed: false,
            owner: msg.sender,
            deadline: deadline,
            priority: priority
        });

        emit TaskCreated(taskId, title);

        return taskId;
    }

  
    function getTask(uint256 taskId)
        external
        view
        taskExists(taskId)
        returns (Task memory)
    {
        return tasks[taskId];
    }

    function updateTask(
        uint256 taskId,
        string calldata newTitle,
        string calldata newDescription,
        uint256 newDeadline,
        Priority newPriority
    ) external taskExists(taskId) onlyOwner(taskId) {
        require(bytes(newTitle).length > 0, "Title cannot be empty");

        Task storage task = tasks[taskId];
        task.title = newTitle;
        task.description = newDescription;
        task.deadline = newDeadline;
        task.priority = newPriority;

        emit TaskUpdated(taskId);
    }

   
    function toggleCompletionStatus(uint256 taskId)
        external
        taskExists(taskId)
        kindOfModifier(taskId)
    {
        Task storage task = tasks[taskId];
        task.completed = !task.completed;

        emit TaskStatusChanged(taskId, task.completed);
    }

    modifier kindOfModifier(uint256 taskId) {
        require(tasks[taskId].owner == msg.sender, "Not task owner");
        _;
    }


    function deleteTask(uint256 taskId)
        external
        taskExists(taskId)
        onlyOwner(taskId)
    {
        delete tasks[taskId];
        emit TaskDeleted(taskId);
    }

 
    function getTotalTasks() external view returns (uint256) {
        return _totalTasksCreated;
    }

   
    function getAllTasks() external view returns (Task[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i < _nextTaskId; i++) {
            if (tasks[i].owner == msg.sender) {
                count++;
            }
        }

        Task[] memory userTasks = new Task[](count);
        uint256 index = 0;
        for (uint256 i = 1; i < _nextTaskId; i++) {
            if (tasks[i].owner == msg.sender) {
                userTasks[index] = tasks[i];
                index++;
            }
        }

        return userTasks;
    }
}
