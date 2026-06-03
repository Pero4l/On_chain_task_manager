const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TaskManager", function () {
  let TaskManager;
  let taskManager;
  let owner;
  let addr1;
  let addr2;

  const PRIORITY_LOW = 0;
  const PRIORITY_MEDIUM = 1;
  const PRIORITY_HIGH = 2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    TaskManager = await ethers.getContractFactory("TaskManager");
    taskManager = await TaskManager.deploy();
  });

  describe("Task Creation", function () {
    it("Should create a task with correct details and emit event", async function () {
      const deadline = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
      
      await expect(
        taskManager.createTask("Task 1", "Description 1", deadline, PRIORITY_MEDIUM)
      )
        .to.emit(taskManager, "TaskCreated")
        .withArgs(1, "Task 1");

      const task = await taskManager.getTask(1);
      expect(task.id).to.equal(1);
      expect(task.title).to.equal("Task 1");
      expect(task.description).to.equal("Description 1");
      expect(task.completed).to.be.false;
      expect(task.owner).to.equal(owner.address);
      expect(task.deadline).to.equal(deadline);
      expect(task.priority).to.equal(PRIORITY_MEDIUM);
    });

    it("Should revert if title is empty", async function () {
      await expect(
        taskManager.createTask("", "Desc", 0, PRIORITY_LOW)
      ).to.be.revertedWith("Title cannot be empty");
    });
  });

  describe("Retrieving Tasks", function () {
    it("Should retrieve a task by ID", async function () {
      await taskManager.createTask("Task 1", "Description 1", 0, PRIORITY_LOW);
      const task = await taskManager.getTask(1);
      expect(task.title).to.equal("Task 1");
    });

    it("Should revert if task does not exist", async function () {
      await expect(taskManager.getTask(99)).to.be.revertedWith("Task does not exist");
    });
  });

  describe("Updating Tasks", function () {
    beforeEach(async function () {
      await taskManager.createTask("Original Title", "Original Desc", 0, PRIORITY_LOW);
    });

    it("Should allow the owner to update task fields and emit event", async function () {
      const newDeadline = 9999999999;
      await expect(
        taskManager.updateTask(1, "Updated Title", "Updated Desc", newDeadline, PRIORITY_HIGH)
      )
        .to.emit(taskManager, "TaskUpdated")
        .withArgs(1);

      const task = await taskManager.getTask(1);
      expect(task.title).to.equal("Updated Title");
      expect(task.description).to.equal("Updated Desc");
      expect(task.deadline).to.equal(newDeadline);
      expect(task.priority).to.equal(PRIORITY_HIGH);
    });

    it("Should revert if a non-owner tries to update", async function () {
      await expect(
        taskManager.connect(addr1).updateTask(1, "Hack Title", "Hack Desc", 0, PRIORITY_HIGH)
      ).to.be.revertedWith("Not task owner");
    });

    it("Should revert if title is empty on update", async function () {
      await expect(
        taskManager.updateTask(1, "", "Updated Desc", 0, PRIORITY_HIGH)
      ).to.be.revertedWith("Title cannot be empty");
    });

    it("Should revert if task does not exist on update", async function () {
      await expect(
        taskManager.updateTask(99, "Title", "Desc", 0, PRIORITY_HIGH)
      ).to.be.revertedWith("Task does not exist");
    });
  });

  describe("Toggling Completion Status", function () {
    beforeEach(async function () {
      await taskManager.createTask("Task 1", "Desc 1", 0, PRIORITY_LOW);
    });

    it("Should allow the owner to toggle completion and emit event", async function () {
      // false -> true
      await expect(taskManager.toggleCompletionStatus(1))
        .to.emit(taskManager, "TaskStatusChanged")
        .withArgs(1, true);

      let task = await taskManager.getTask(1);
      expect(task.completed).to.be.true;

      // true -> false
      await expect(taskManager.toggleCompletionStatus(1))
        .to.emit(taskManager, "TaskStatusChanged")
        .withArgs(1, false);

      task = await taskManager.getTask(1);
      expect(task.completed).to.be.false;
    });

    it("Should revert if a non-owner tries to toggle", async function () {
      await expect(
        taskManager.connect(addr1).toggleCompletionStatus(1)
      ).to.be.revertedWith("Not task owner");
    });

    it("Should revert if task does not exist on toggle", async function () {
      await expect(
        taskManager.toggleCompletionStatus(99)
      ).to.be.revertedWith("Task does not exist");
    });
  });

  describe("Deleting Tasks", function () {
    beforeEach(async function () {
      await taskManager.createTask("Task 1", "Desc 1", 0, PRIORITY_LOW);
    });

    it("Should allow the owner to delete task and emit event", async function () {
      await expect(taskManager.deleteTask(1))
        .to.emit(taskManager, "TaskDeleted")
        .withArgs(1);

      await expect(taskManager.getTask(1)).to.be.revertedWith("Task does not exist");
    });

    it("Should revert if non-owner tries to delete", async function () {
      await expect(
        taskManager.connect(addr1).deleteTask(1)
      ).to.be.revertedWith("Not task owner");
    });

    it("Should revert if task does not exist on delete", async function () {
      await expect(
        taskManager.deleteTask(99)
      ).to.be.revertedWith("Task does not exist");
    });
  });

  describe("Get Total Tasks Count", function () {
    it("Should correctly return total tasks created ever", async function () {
      expect(await taskManager.getTotalTasks()).to.equal(0);

      await taskManager.createTask("Task 1", "Desc 1", 0, PRIORITY_LOW);
      expect(await taskManager.getTotalTasks()).to.equal(1);

      await taskManager.createTask("Task 2", "Desc 2", 0, PRIORITY_MEDIUM);
      expect(await taskManager.getTotalTasks()).to.equal(2);

      // Deleting a task should not decrement the total tasks created ever count
      await taskManager.deleteTask(1);
      expect(await taskManager.getTotalTasks()).to.equal(2);
    });
  });

  describe("Retrieving All Tasks (getAllTasks)", function () {
    it("Should retrieve only the active tasks belonging to the caller", async function () {
      // Owner creates task 1 and task 2
      await taskManager.createTask("Owner Task 1", "Desc 1", 0, PRIORITY_LOW);
      await taskManager.createTask("Owner Task 2", "Desc 2", 0, PRIORITY_MEDIUM);

      // Addr1 creates task 3
      await taskManager.connect(addr1).createTask("Addr1 Task 1", "Desc 3", 0, PRIORITY_HIGH);

      // Fetch owner tasks
      const ownerTasks = await taskManager.getAllTasks();
      expect(ownerTasks.length).to.equal(2);
      expect(ownerTasks[0].title).to.equal("Owner Task 1");
      expect(ownerTasks[1].title).to.equal("Owner Task 2");

      // Fetch addr1 tasks
      const addr1Tasks = await taskManager.connect(addr1).getAllTasks();
      expect(addr1Tasks.length).to.equal(1);
      expect(addr1Tasks[0].title).to.equal("Addr1 Task 1");

      // Delete task 1 (owner task)
      await taskManager.deleteTask(1);
      
      const ownerTasksAfterDelete = await taskManager.getAllTasks();
      expect(ownerTasksAfterDelete.length).to.equal(1);
      expect(ownerTasksAfterDelete[0].title).to.equal("Owner Task 2");
    });
  });
});
